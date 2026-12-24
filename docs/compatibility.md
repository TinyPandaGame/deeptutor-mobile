# 兼容范围与上游依据

开发版源码以官方 [DeepTutor v1.7.7](https://github.com/HKUDS/DeepTutor/tree/v1.7.7) 为适配目标，继续支持 [v1.7.4](https://github.com/HKUDS/DeepTutor/tree/v1.7.4)。已发布的 Android 0.4.9 包仍以 1.7.4 为目标。详见[本地验证记录](validation.md)。

## 1.7.7 与 1.7.4 的差异

对比官方 [1.7.4 接口定义](https://github.com/HKUDS/DeepTutor/blob/v1.7.4/web/contracts/schema/openapi.json) 和 [1.7.7 接口定义](https://github.com/HKUDS/DeepTutor/blob/v1.7.7/web/contracts/schema/openapi.json)，路径数从 606 增至 622，原有路径和方法都保留。以下范围只覆盖客户端已有工作流。上游 Web 的消息排队操作、PDF 分屏等独立界面未移植。

| 功能 | 移动端处理 |
| --- | --- |
| 推理强度 | 根据 `/api/system/update` 返回的完整版本号与模型能力共同判断。1.7.3 至 1.7.7 的正式版可按模型支持发送 `reasoning_effort`。老版本、未知版本、带后缀或探测失败时省略该字段。感谢 [@hy2017 在 PR #2 中定位问题](https://github.com/TinyPandaGame/deeptutor-mobile/pull/2)。 |
| 判题与错题 | 1.7.4 识别判题专用回复的首行。收到 [1.7.7 结构化判定](https://github.com/HKUDS/DeepTutor/blob/v1.7.7/deeptutor/api/routers/quiz_judge.py) 后以它为准，等到完成事件才收录错题。结果未确认、互相矛盾或置信度不足时不收录。 |
| 修改后再问 | 保留数字和字符串消息编号。按[上游分支规则](https://github.com/HKUDS/DeepTutor/blob/v1.7.7/web/lib/message-branches.ts)优先使用已选分支，否则优先较长的分支。同一条路径用于继续提问、引用和收录错题。 |
| 进行中 | 同时有正在运行或等待回答的任务和排队任务时，先接续前者。 |
| 附件和朗读 | 沿用原来的下载与朗读接口。测试覆盖账号、工作区、附件内容和 1.7.7 朗读服务的用户标识。 |
| 可选扩展 | 个人模型与保留错题的对话删除支持 1.7.1、1.7.2、1.7.4、1.7.7。删除要求 SQLite 和本地磁盘附件。扩展需独立部署。 |

1.7.3、1.7.5、1.7.6 的推理强度判断有客户端边界测试，未对这三个版本做整套服务端回归。历史客户端 0.4.5 以 [v1.7.2](upstream-1.7.2.md) 为目标，1.7.1 的兼容记录见 [v1.7.1](upstream-1.7.1.md)。

## 连接与功能范围

客户端探测认证状态的字段结构；它没有公开、稳定、免权限的上游版本协商接口，**不会把状态探测通过说成已自动确认服务版本**。请管理员确认安装的是该版本。功能模块可选安装；若服务没有相应模块，客户端显示错误或保留入口，不承诺缺失功能可用。

| 能力 | 已核对的上游契约 | 当前客户端范围 |
| --- | --- | --- |
| 认证探测 | `GET /api/auth/status`: enabled, authenticated, user_id, username, role | 缺字段拒绝连接；200 + authenticated=false 也会触发续期 |
| 单用户 | enabled=false, authenticated=true, user_id=local-admin | 私有网入口免登录；不伪造账号或发送登录请求 |
| 账号登录 | `POST /api/auth/login`, JSON username/password；用户信息 + HttpOnly dt_token Cookie | 安全存储；原生使用 Bearer；内联内容画布不接收凭据 |
| HTTP / WS 认证 | REST 使用 Bearer；WebSocket 握手使用 dt_token Cookie | 显式传递当前会话，禁用共享 Cookie；仅发送到当前服务 |
| 聊天 | `/ws`, protocol_version=2.0、start_turn、content / result / done / seq | 流式回复、互动题卡、停止与恢复 |
| 进行中 | `/api/sessions` 的 `status` / `active_turn_id`，会话详情的 `active_turns`，`/ws` 的 subscribe_turn、submit_user_reply、cancel_turn | 同一服务、账号及工作区接续电脑发起的任务；回到前台或网络恢复后读取原会话并补读事件 |
| 拍照录题 | 复用模型列表和 `/ws` 图片附件，随后 `/api/question-notebook/entries/upsert` | 提取→校对→确认保存；原图独立上传给错题记录。需要可用的图片输入模型，不是离线 OCR；不新增服务器接口 |
| 学习数据 | `/api/sessions`、question-notebook、reading/materials、notebooks | 客户端页面通过同源 API 操作；错题使用服务端搜索与分页 |
| 资料上传 | multipart file 到 `/api/reading/materials` | 格式由服务端支持列表决定，默认 PDF / DOCX / TXT；上限 25 MB，确认后上传 |
| 原生模块 | reading、books、mastery-paths、notebooks、documents、partners、memory、calendar、workspace 等 API | 以迁移说明列出的实现与限制为准；不打开上游应用网页 |

首版适配内建用户名密码认证。PocketBase 返回形态相似，但未实测，暂不列为已支持；设备凭据、session-handoff、OAuth-only、外部登录网关未适配。需要改密或管理员限制时在服务允许的网页操作；客户端不绕过服务端策略。

普通账号的个人 API Key 管理由本仓库[可选服务端扩展](../server/README.md)提供，不是官方 1.7.1 / 1.7.2 原样部署的内置接口。扩展严格检查上游版本；未安装时，模型选择回退到官方已授权模型列表。

2026-11-22 已验证服务端扩展在官方 **1.7.4** 上的个人模型、会话删除、错题照片保留及拍照录题协议，并验证由 1.7.1 创建的合成数据可由 1.7.4 读取。一个现有实例升级后也通过生产 HTTPS 登录、模型识图、错题保存及删除聊天保留照片的接口实测，详见[服务端验证](../server/README.md#174-服务端兼容验证2026-11-22)。

「进行中」已在官方 **1.7.4** 实例上用合成对话完成双连接接口验收。电脑连接发起，手机连接断线重订阅并补答，双方收到同一终态和持久结果。停止操作也在两个连接得到同一状态。客户端断线期间，主机仍在线时可恢复任务。此次未做设备界面验收。

0.4.7 新增按模型能力选择推理强度、新对话继承工作区知识库、精通学习题库搜索与分页、教材章节与小节的修改预览和撤销，以及阅读页测验、逐题提示、服务端判分和 PDF 原页全屏。书籍编辑、阅读测验会探测服务接口。推理强度需服务端支持该请求字段、所选模型支持该档位。知识库默认引用由当前工作区的服务决定。阅读家长报告仍需官方界面与已有权限。

## 官方源码依据

- [auth.py，v1.7.1](https://github.com/HKUDS/DeepTutor/blob/v1.7.1/deeptutor/api/routers/auth.py)：状态、登录、Bearer 与 Cookie 优先级、免登录身份、私有入口限制。
- [web/proxy.ts，v1.7.1](https://github.com/HKUDS/DeepTutor/blob/v1.7.1/web/proxy.ts)：前端同源 API/WS 代理与页面登录跳转。
- [web/next.config.js，v1.7.1](https://github.com/HKUDS/DeepTutor/blob/v1.7.1/web/next.config.js)：前后端地址、配置来源与局域网开发来源。
- [sessions.py](https://github.com/HKUDS/DeepTutor/blob/v1.7.1/deeptutor/api/routers/sessions.py)、[reading.py](https://github.com/HKUDS/DeepTutor/blob/v1.7.1/deeptutor/api/routers/reading.py)、[question_notebook.py](https://github.com/HKUDS/DeepTutor/blob/v1.7.1/deeptutor/api/routers/question_notebook.py)、[notebook.py](https://github.com/HKUDS/DeepTutor/blob/v1.7.1/deeptutor/api/routers/notebook.py)：列表/详情/上传/错题写入响应结构。
- [turn_protocol.py](https://github.com/HKUDS/DeepTutor/blob/v1.7.1/deeptutor/api/contracts/turn_protocol.py)：v2 start_turn、seq 和流式事件类型。
- [API main.py](https://github.com/HKUDS/DeepTutor/blob/v1.7.1/deeptutor/api/main.py)：健康端点不等于应用版本协商。
- [Expo SDK 57 fetch](https://docs.expo.dev/versions/v57.0.0/sdk/expo/#expofetch-api)、[SecureStore](https://docs.expo.dev/versions/v57.0.0/sdk/securestore/)、[FileSystem](https://docs.expo.dev/versions/v57.0.0/sdk/filesystem/)：使用当前 SDK API；copy 是异步操作。
- [Apple NSAllowsLocalNetworking](https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity/nsallowslocalnetworking)、[Android 网络安全配置](https://developer.android.com/privacy-and-security/security-config)：平台权限与 HTTP 边界。

源码核对、自动测试、手机交互和真实部署测试是不同层次；实际完成的层次见 `validation.md`。写入测试仅使用虚拟账号与虚拟数据。
