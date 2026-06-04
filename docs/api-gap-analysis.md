# 后台 vs 前端 API 差距分析（基于最新前端设计文档）

> **说明**：前端使用 Next.js，`/api/...` 是 Next.js 自身的路由层，会再转发到后台。路由前缀差异由前端代理层处理，后台无需改动路径。

## 总览

| 模块 | 状态 | 说明 |
|------|------|------|
| 基础设施 | ⚠️ 需改 | 统一响应格式不符合前端约定 |
| Conversations | ⚠️ 结构性变化 | Segment 需独立实体；树形返回结构 |
| Chat (SSE) | ⚠️ 需扩展 | message 模块已有存储，缺 SSE + LLM 调用 |
| User Profile | ⚠️ 缺口多 | 缺当前用户接口、preferences 结构不符 |
| Documents (RAG) | ❌ 未实现 | 整个模块不存在 |

---

## 一、基础设施层

### 统一响应格式

- **前端期望**：
  ```json
  { "data": "<payload>", "error": null }
  // 出错时
  { "data": null, "error": { "code": "ERROR_CODE", "message": "描述" } }
  ```
- **后台现状**：直接返回裸数据或抛 NestJS 默认异常格式
- **改动**：实现全局 `ResponseInterceptor` + `HttpExceptionFilter`

---

## 二、Conversations 模块

### 核心结构变化：Segment 成为独立实体

新版前端设计将 Segment 和 Message **明确分离为两个互相嵌套的概念**：

```
Conversation
└── rootSegment (Segment)
    ├── msg1  [user]     childSegments: []
    └── msg2  [assistant] childSegments:
        └── seg2 (Segment)  parentMessageId: msg2, checkedContext: "..."
            ├── msg3  [user]      childSegments: []
            └── msg4  [assistant] childSegments: []
```

**前端数据模型：**
```typescript
Segment {
  id: string
  parentMessageId?: string   // 触发此分支的 AI 消息 ID
  checkedContext?: string    // 触发分支时选中的文本
  messages: Message[]
}

Message {
  id: string
  conversationId: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  contextUsed?: string
  childSegments: Segment[]   // 从此消息派生的子分支（通常是 AI 消息才有）
}
```

**后台现状（不符合）：**
- Message 上有 `parentMessageId` + `selectedContent` — 概念混在 Message 里
- 无 Segment 实体，无 `segmentId` 概念
- Message 无 `childSegments` 字段

**需要的数据库变更：**

| 操作 | 内容 |
|------|------|
| 新增实体 | `Segment { id, conversationId, parentMessageId?, checkedContext?, createdAt }` |
| Message 新增字段 | `segmentId` FK → Segment |
| Message 删除字段 | `parentMessageId`、`selectedContent`（概念移到 Segment） |
| Conversation 新增字段 | `activeSegmentId`（当前激活的分支） |
| Conversation 修改字段 | `rootMessageId` → `rootSegmentId`（指向根 Segment） |

---

### 现有接口状态

| 方法 | 后台路径 | 状态 |
|------|---------|------|
| POST | `/conversations` | ⚠️ 入参格式变化 |
| GET | `/conversations/user` | ⚠️ 响应结构不符 |
| GET | `/conversations/:id` | ⚠️ 需返回树形 rootSegment 结构 |

### 缺失接口

| 方法 | 路径（转发后） | 说明 |
|------|------------|------|
| PATCH | `/conversations/:id` | 更新 title、activeSegmentId |
| DELETE | `/conversations/:id` | 删除对话 |
| POST | `/conversations/:id/segments` | 新增 Segment（选中内容继续追问） |

### 各接口具体变化

**POST `/conversations`（创建对话）**
- 前端新格式：`{ "firstMessage": "string（必填）", "title": "string（可选，缺省截取 firstMessage 前 28 字）" }`
- 后台现格式：`{ "title": "string", "firstMessage": { "content": "string" } }`
- 需要：`firstMessage` 改为字符串；`title` 改为可选

**GET `/conversations`（列表）**
- 前端期望增加分页：`?page=1&pageSize=20`，返回 `{ items, total, page, pageSize }`
- 列表项包含 `activeSegmentId`、`messageCount`，不包含 messages 和 segments 详情

**GET `/conversations/:id`（单条，含完整树）**
- 前端期望返回 `rootSegment`（递归树结构），不是平铺 messages 数组
- 每条 Message 含 `childSegments[]`，每个 Segment 含 `messages[]`
- 需要后台查出所有 segments + messages 后在 service 层组装树

**POST `/conversations/:id/segments`（新增分支）**
- 请求体：`{ "parentMessageId": "msg2", "checkedContext": "选中文本" }`
- 返回：新建的 Segment 对象，同时更新 Conversation.activeSegmentId

---

### Message 字段差距

| 字段 | 前端期望 | 后台现状 |
|------|---------|---------|
| `role` | `'user' \| 'assistant'` | `'user' \| 'ai'` ❌ |
| `segmentId` | 无（消息归属由 Segment 内的 messages[] 体现） | 需新增 FK |
| `timestamp` | number（Unix ms） | `createdAt: Date` ⚠️ |
| `contextUsed` | 可选字符串 | ❌ 无此字段 |
| `childSegments` | `Segment[]` | ❌ 无此字段（需组装） |
| `parentMessageId` | 无（移到 Segment） | 需删除或忽略 |
| `selectedContent` | 无（移到 Segment.checkedContext） | 需删除或忽略 |

---

## 三、Chat 模块

**复用 message 模块，需扩展。** 前端期望：

```
POST /chat
Body: {
  conversationId: string,
  segmentId: string,
  messages: [{ role, content }],
  context: string,
  responseStyle: 'concise' | 'balanced' | 'detailed'
}
Response: SSE 流
  data: {"content": "..."}
  data: [DONE]
```

**现有 message 模块已覆盖：** 消息持久化存储、按会话查询

**需要新增：**
- SSE 流式响应（`@Sse()` 装饰器）
- LLM 调用逻辑（context + messages → 流式回答）
- 新增请求字段：`segmentId`、`context`、`responseStyle`
- AI 回复流结束后自动保存 Message 到 DB（关联 segmentId）

---

## 四、User 模块

### 现有接口

| 方法 | 后台路径 | 状态 |
|------|---------|------|
| POST | `/users/register` | ✅ 可保留 |
| POST | `/users/login` | ✅ 可保留 |
| GET | `/users/:id` | ⚠️ 前端用 `GET /user`（当前用户，不传 id） |

### 缺失接口

| 方法 | 路径（转发后） | 说明 |
|------|------------|------|
| GET | `/user` | 返回当前登录用户（从 JWT 取 id） |
| PATCH | `/user` | 更新 displayName、username |
| GET | `/user/preferences` | 获取用户偏好设置 |
| PATCH | `/user/preferences` | 更新偏好设置 |

### 数据模型差距

**User 实体缺少字段：** `displayName`、`avatarUrl`

**UserPreferences 结构不符：**
- 前端期望结构化：`{ language, responseStyle, streamingEnabled, autoTitle, fontSize }`
- 后台现状：非结构化文本存 Memory 表（`type=preference`）
- 需要：新增 `UserPreferences` 实体或在 User 表加 JSON 列

---

## 五、Documents 模块（RAG）

**完全未实现。** 前端期望：

| 方法 | 路径（转发后） | 说明 |
|------|------|------|
| GET | `/documents` | 文档列表 |
| POST | `/documents` | 上传文件（multipart/form-data） |
| GET | `/documents/:id` | 查询处理状态（processing / ready / error） |
| DELETE | `/documents/:id` | 删除文档 |

所需实体：`{ id, name, size, mimeType, status, uploadedAt, excerpt?, errorMessage? }`

---

## 六、优先级建议

| 优先级 | 工作项 |
|--------|--------|
| P0 | 实现统一响应格式（`ResponseInterceptor` + `HttpExceptionFilter`） |
| P0 | **新增 Segment 实体**；Message 加 `segmentId`、调整 `role` 值、加 `contextUsed` |
| P0 | Conversation 加 `activeSegmentId`、`rootSegmentId`；移除 `rootMessageId` |
| P0 | `GET /conversations/:id` 组装并返回 rootSegment 树形结构 |
| P0 | `POST /conversations` 入参格式对齐（firstMessage 改字符串，title 可选） |
| P0 | `POST /conversations/:id/segments` 新增分支接口 |
| P0 | `PATCH /conversations/:id`、`DELETE /conversations/:id` |
| P0 | 列表接口加分页 |
| P0 | `GET /user`（当前用户）；`PATCH /user` |
| P1 | UserPreferences 结构化存储；`GET/PATCH /user/preferences` |
| P1 | Chat SSE：LLM 调用 + 流式响应 + 自动保存消息 |
| P2 | Documents 模块（RAG 文件上传） |
