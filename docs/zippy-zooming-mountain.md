# 重新设计 frontend 模块中的 Conversation / Message 结构

## Context

当前设计的问题：
- 层级关系放在 **Conversation** 层（`parentId`、`childConversations`），实际应放在 **Message** 层
- `Message.segmentIndex` 无法表达"选中父消息哪段内容发起追问"的语义

新设计核心思路：
- **Conversation**：一次对话的元数据 + 指向 **rootMessage**（第一条消息的入口指针）
- **Message**：用图结构存储，每条消息持有 `parentMessageId`，形成消息树；同时保留 `conversationId` 用于高效查询
- 追问消息额外携带 `selectedContent`（父 AI 消息中被高亮的文字片段），且只有 role=AI 的消息可被追问

---

## 新数据模型

### Conversation Entity
```
id              | PrimaryGeneratedColumn
title           | string
user            | ManyToOne → User
rootMessageId   | number | null  ← 指向第一条 Message (nullable FK)
rootMessage     | ManyToOne → Message (nullable, JoinColumn)
messages        | OneToMany → Message  ← 用于 findOne 时一次性加载全部消息
createdAt       | CreateDateColumn
updatedAt       | UpdateDateColumn
```
**移除**：`parentId`、`parent`（self-ref）、`childConversations`（self-ref）

### Message Entity
```
id              | PrimaryGeneratedColumn
content         | text
role            | enum(USER | AI)
conversationId  | number          ← 保留，用于高效查询
conversation    | ManyToOne → Conversation
parentMessageId | number | null   ← 图结构父节点指针
parentMessage   | ManyToOne → Message (nullable, self-ref)
children        | OneToMany → Message (self-ref)
selectedContent | text | null     ← 追问时父 AI 消息被高亮的原文片段
createdAt       | CreateDateColumn
```
**移除**：`segmentIndex`

---

## 实际数据库表结构说明

### `conversation` 表（实际存储的列）
```
id              INT  PK
title           VARCHAR
userId          INT  FK → user.id
rootMessageId   INT  FK → message.id  NULLABLE   ← 首条消息创建后回写
createdAt       TIMESTAMP
updatedAt       TIMESTAMP
```

### `message` 表（实际存储的列）
```
id                INT  PK
content           TEXT
role              ENUM('user', 'ai')
conversationId    INT  FK → conversation.id      ← 表示属于哪个会话，用于高效查询
parentMessageId   INT  FK → message.id  NULLABLE ← 图结构父节点，NULL 表示顶层消息
selectedContent   TEXT NULLABLE                  ← 追问时父 AI 消息被选中的原文
createdAt         TIMESTAMP
```

> **OneToMany 不产生数据库列。**  
> `Conversation.messages` 只是 TypeORM 的导航属性（inverse side），  
> 背后依赖的是 `message.conversationId` 这个 FK。  
> 查询时 TypeORM 自动生成 `SELECT * FROM message WHERE conversation_id = X`。  
> 图结构通过 `parentMessageId` 自引用 FK 实现，`conversationId` 仅作分组用途。

---



### 1. `entities/conversation.entity.ts`
- 移除 `parentId`、`parent`、`childConversations`、`messages` OneToMany
- 新增 `rootMessageId`（nullable Column）、`rootMessage`（nullable ManyToOne → Message）、`createdAt`、`updatedAt`

### 2. `entities/message.entity.ts`
- 移除 `segmentIndex`
- 新增 `parentMessageId`（nullable Column）、`parentMessage`（ManyToOne self-ref）、`children`（OneToMany self-ref）、`selectedContent`（nullable text）、`createdAt`

### 3. 新建 `dto/create-conversation.dto.ts`
```typescript
export class CreateConversationDto {
  title: string;
  firstMessage: {
    content: string;
    // role 固定为 USER，不由调用方传入
  };
}
```
> `POST /conversations` 必须同时携带第一条消息，否则不创建 Conversation。Service 层创建 root Message 时 role 硬编码为 `MessageRole.USER`。

### 4. 新建 `dto/create-message.dto.ts`
```typescript
export class CreateMessageDto {
  conversationId: number;
  content: string;
  role: MessageRole;
  parentMessageId?: number;   // 指向 role=AI 的父消息
  selectedContent?: string;   // 父 AI 消息中被选中的文字片段
}
```

### 5. `services/conversation.service.ts`
- 移除 `createChildConversation()`
- `create()` 重写为事务操作（使用 `DataSource.transaction`）：
  1. 在事务中先创建 Conversation（`rootMessageId = null`）
  2. 创建 root Message（`conversationId` = 新会话 id，`parentMessageId = null`）
  3. 回写 `conversation.rootMessageId = rootMessage.id`
  4. 同步将 root message 写入短期记忆
  5. 返回带 rootMessage 的 Conversation
- `findByUser()`：移除 `relations: ['messages']`
- `findOne()`：同时加载所有 messages（`relations: ['messages']`），返回时消息按 `createdAt ASC` 排列，前端可通过 `rootMessageId` + `parentMessageId` 自行组树
- 移除 `setRootMessage()` 辅助方法（已内联到事务中）

### 6. `services/message.service.ts`
- `create()` 参数改用 `CreateMessageDto`，写入 `parentMessageId`、`selectedContent`
- 业务校验：若传入 `parentMessageId`，查库确认对应消息 role 必须为 AI，否则抛 400
- **不再**负责创建 root message（由 ConversationService 在事务中完成）
- `findByConversation()` 返回全部消息平铺（含子追问），前端自行组树

### 7. `controllers/conversation.controller.ts`
- 入参改用 `CreateConversationDto`
- 移除 `POST /conversations/child` 端点

### 8. `controllers/message.controller.ts`
- 入参改用 `CreateMessageDto`
- 移除 `segmentIndex` 引用

---

## API 变更对照

| 旧端点 | 新端点 | 变化 |
|---|---|---|
| `POST /conversations` | `POST /conversations` | body 新增 `firstMessage` 字段；原子创建 Conversation + root Message |
| `POST /conversations/child` | **删除** | 层级移到 Message |
| `GET /conversations/user` | `GET /conversations/user` | 不变 |
| `GET /conversations/:id` | `GET /conversations/:id` | 返回中含 `rootMessageId` + 完整 `messages` 数组（含追问消息），一次 API 获取全部，前端组树 |
| `POST /messages` | `POST /messages` | 仅用于后续消息；新增 `parentMessageId?`（限AI消息）、`selectedContent?`；移除 `segmentIndex` |
| `GET /messages/conversation/:id` | `GET /messages/conversation/:id` | 返回全部消息平铺（含追问），前端组树 |
| `GET /messages/:id` | `GET /messages/:id` | 不变 |

---

## 验证方案

1. 启动服务，确认无编译报错
2. `POST /conversations` 只传 title（不带 firstMessage）→ 返回 400
3. `POST /conversations` 带 title + firstMessage → 成功，返回 Conversation 含 rootMessage（id 不为 null）
4. `POST /messages` 创建后续消息（不传 parentMessageId）→ 成功
5. `POST /messages` 传 `parentMessageId` 指向 AI 消息 + `selectedContent` → 成功创建追问消息
6. `POST /messages` 传 `parentMessageId` 指向 USER 消息 → 返回 400
7. `GET /messages/conversation/:id` 确认返回所有消息（含追问），每条含 `parentMessageId`、`selectedContent`、`createdAt`
