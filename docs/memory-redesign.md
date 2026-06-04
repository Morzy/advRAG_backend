# Memory 系统重新设计

## Context

目标：
1. 用户长期记忆 —— 存储用户偏好（原 `isBackground: true`），支持用户自定义配置
2. 对话短期记忆 —— 以 root message 起始，**≤5 条**时存全量；当第 6 条消息创建后，**异步**将前 5 条压缩进 DB，短期内存窗口滑动
3. LLM 压缩暂不接入，预留接口占位

---

## 数据库变更

### Memory Entity（重新设计）

**移除**：`isBackground: boolean`  
**新增**：
- `type: MemoryType` enum（`preference | long_term | conversation_summary`）
- `conversationId: number | null`（会话摘要专用）
- `compressedUpToMessageId: number | null`（标记压缩到哪条消息）

```typescript
enum MemoryType {
  PREFERENCE = 'preference',             // 用户偏好设置
  LONG_TERM = 'long_term',               // 用户长期记忆
  CONVERSATION_SUMMARY = 'conversation_summary',  // 对话窗口压缩摘要
}

@Entity()
class Memory {
  id: number
  type: MemoryType
  content: string
  user: User
  conversationId: number | null        // CONVERSATION_SUMMARY 时有值
  compressedUpToMessageId: number | null  // 压缩到哪条 message id
  createdAt: Date
}
```

### 实际数据库 `memory` 表新列
```
type                      ENUM('preference','long_term','conversation_summary')
conversationId            INT  FK→conversation  NULLABLE
compressedUpToMessageId   INT  FK→message        NULLABLE
```

---

## Message Entity 补充字段

### message 表新增列
```
level    INT  NOT NULL  DEFAULT 1   ← root message=1，每向下一层 +1
```

**赋值逻辑（在 MessageService / ConversationService 创建 message 时）：**
- `parentMessageId == null`（root message）→ `level = 1`
- `parentMessageId != null` → 查父消息的 `level`，`level = parent.level + 1`

`level` 字段用于压缩判断："超过5个message"指从 level=1 起，沿线性主链累计消息数量。

---



**压缩窗口大小**：5 条消息  
**触发时机**：每次 `MessageService.create()` 后，**无 await** 异步执行检查

```
checkAndCompressAsync(conversationId, userId):
  1. 查找该会话最新一条 CONVERSATION_SUMMARY，取 compressedUpToMessageId（无则为 0）
  2. 查询 message 表中 conversationId=X AND id > lastCompressedId，按 createdAt ASC
  3. 若数量 > 5：
     a. 取前 5 条（oldest5）
     b. 拼接内容 → 生成摘要文本（占位：格式化文本；后续替换为 LLM 调用）
     c. INSERT Memory { type=CONVERSATION_SUMMARY, conversationId, compressedUpToMessageId=oldest5[4].id, content=summary }
     d. 清空该会话的 in-memory shortTermHistory，重建：summaries文本 + 剩余未压缩消息
```

**重建 in-memory 短期记忆：**  
- 取该会话所有 CONVERSATION_SUMMARY（按 createdAt ASC）→ 拼接为上下文前缀  
- 取 id > lastCompressedId 的 message → 逐条加入

---

## 服务层变更

### MemoryService（重新设计）

#### 方法重命名/调整
| 旧方法 | 新方法 | 变化 |
|---|---|---|
| `addBackgroundMemory()` | `addPreference()` | type 改为 PREFERENCE |
| `getBackgroundMemories()` | `getPreferences()` | where type=PREFERENCE |
| `addLongTermMemory()` | `addLongTermMemory()` | type 改为 LONG_TERM |
| `getLongTermMemory()` | `getLongTermMemory()` | where type=LONG_TERM |

#### 新增方法
- `checkAndCompressAsync(conversationId, userId)` — 无 await，后台运行
- `compressWindow(conversationId, userId, messages, upToId)` — 生成摘要并存 DB（占位实现）
- `getConversationSummaries(conversationId)` — 取所有 CONVERSATION_SUMMARY
- `rebuildShortTermMemory(conversationId)` — 从 DB 重建 in-memory 历史

#### getCombinedMemory 更新
```typescript
{
  preferences: Memory[],
  longTerm: Memory[],
  conversationSummaries: Memory[],       // 新增
  recentMessages: Message[],             // 新增：未压缩的最近消息
}
```

### MessageService（小改动）

`create()` 方法签名增加 `userId: number` 参数，末尾加一行（无 await）：
```typescript
async create(dto: CreateMessageDto, userId: number): Promise<Message>
  ...
  this.memoryService.checkAndCompressAsync(dto.conversationId, userId);  // 无 await
```

### ConversationService（小改动）

`create()` 事务中已有 `addShortTermMemory`，无需改动。

---

## 控制器变更

### MemoryController

| 旧端点 | 新端点 | 变化 |
|---|---|---|
| `POST /memories/background` | `POST /memories/preference` | 路径改名 |
| `GET /memories/background` | `GET /memories/preference` | 路径改名 |
| `POST /memories/long-term` | `POST /memories/long-term` | 不变 |
| `GET /memories/long-term` | `GET /memories/long-term` | 不变 |
| *(无)* | `GET /memories/conversation/:conversationId` | 新增：获取某会话的摘要列表 |

---

## 文件清单

1. `entities/memory.entity.ts` — 添加 MemoryType enum，替换字段
2. `entities/message.entity.ts` — 新增 `level: number` 字段
3. `services/memory.service.ts` — 重新实现压缩逻辑，重命名方法
4. `services/message.service.ts` — 增加 userId 参数，计算 level，触发异步压缩
5. `services/conversation.service.ts` — 事务中创建 root message 时设 level=1
6. `controllers/memory.controller.ts` — 路径改名，新增会话摘要端点
7. `controllers/message.controller.ts` — `create()` 从 ClsService 取 userId，传入 service

---

## 验证方案

1. `POST /memories/preference` 添加偏好 → DB 中 type=preference
2. `POST /conversations`（带 firstMessage）→ DB 中第 1 条 message
3. 连续 `POST /messages` 创建 4 条 → 共 5 条，无压缩记录
4. 再创建第 6 条 → 异步压缩触发，短暂延迟后 DB 出现 1 条 type=conversation_summary，`compressedUpToMessageId` = 第 5 条 message.id
5. `GET /memories/conversation/:id` → 返回上步的摘要
6. `getCombinedMemory` 返回结构包含 `conversationSummaries` 和 `recentMessages`
