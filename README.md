# DeepTutor Mobile

**在手机%平板上使用你自己的 DeepTutor。**

DeepTutor 的非官方 Android / iOS 客户端，支持拍照提问、资料阅读和错题整理。界面为简体中文，需连接自己部署的服务。Android 0.4.9 适配 DeepTutor 1.7.4。

当前开发版源码已针对 DeepTutor 1.7.7 做本地接口验证，继续兼容 1.7.4。下方已发布的 0.4.9 下载包不包含这批改动。详见[兼容范围](docs/compatibility.md)。

## 下载与安装

Android 0.4.9 换上新的翻页图标，并将学习工具、设置和对话操作收进右侧抽屉。旧版可从「我的 → 应用更新」下载完整 APK。[GitHub Release](https://github.com/TinyPandaGame/deeptutor-mobile/releases/tag/v0.4.9) · [发行说明](docs/releases/0.4.9.md)

| 平台 | 下载 | 安装方式 |
| --- | --- | --- |
| Android | [0.4.9 APK（ARM64）](https://github.com/TinyPandaGame/deeptutor-mobile/releases/download/v0.4.9/deeptutor-mobile-0.4.9-arm64-v8a.apk) | 下载完整包安装，沿用原发行签名 |
| iOS | [Xcode 工程 ZIP](https://github.com/TinyPandaGame/deeptutor-mobile/releases/download/v0.3.2/deeptutor-mobile-0.3.2-ios-project.zip) | 在 Mac 上自行构建和签名，暂无可直接安装的 IPA |

iOS 环境准备和构建步骤见[构建指南](docs/build.md)。

## 可以做什么

### 拍照提问，继续追问

输入文字或拍照提问，查看讲解、切换模型；编辑问题时保留原对话分支。从“进行中”接续电脑上的任务，在手机上补答或停止。

### 阅读资料，保存笔记

阅读 PDF 原页、完成逐页测验并获取原文提示；编辑教材章节，预览或撤销内容修改。收藏内容可另存为笔记、导出与分享。

### 整理错题，随时复习

在错题本拍照或选图提取题目，校对后连同原图保存，支持搜索、编辑和分页查看。照片识别需要服务端配置支持图片输入的模型。

更多模块与支持范围见[功能对应表](docs/feature-coverage.md)，具体能力取决于服务端配置。

## 开始使用

1. 按[电脑接入](docs/connect-computer.md)或[服务器接入](docs/connect-server.md)指南启动 DeepTutor，并保持服务在线。
2. 打开客户端，选择“我的电脑”或“我的服务器”，填写服务地址。
3. 按服务设置登录，开始使用。连接与登录会保存，下次打开自动恢复。

Android 支持扫码填地址，也可手动输入。下载[离线二维码网页](https://github.com/TinyPandaGame/deeptutor-mobile/releases/download/v0.4.9/connect-qr.html)，在电脑浏览器中打开，选择连接类型并输入服务地址后生成二维码。在手机连接页点「扫码填地址」，核对后点「下一步」。

默认使用「墨线漫画」主题，可在「我的 → 设置 → 外观主题」切换为「经典」。应用会保留已经手动选定的主题。

手机连接电脑时请使用电脑的局域网地址，不能填写 `localhost`。公网服务须启用账号认证。

个人 API Key 与保留错题照片的彻底删除需要[服务端扩展](server/README.md)；删除功能要求更新至本版扩展。Key 保存在你连接的服务器上，请连接自己管理或信任的服务。

## 当前状态

0.4.9 提供源码、独立 Android APK 和离线二维码网页。新版桌面图标随完整 APK 提供。iOS 工程为 0.3.2。详见[验证记录](docs/validation.md)、[更新说明](docs/updates.md)和[安全审计](docs/security-review.md)。

## 开发与开源

[开发指南](docs/build.md) · [界面与预设设计](docs/mobile-ui.md) · [验收工具](docs/verification-tools.md) · [兼容范围](docs/compatibility.md) · [版本规则](docs/versioning.md) · [问题反馈](https://github.com/TinyPandaGame/deeptutor-mobile/issues)

采用 [Apache-2.0](LICENSE)，基于 [HKUDS/DeepTutor](https://github.com/HKUDS/DeepTutor) 服务接口开发。上游归属及第三方许可见 [NOTICE](NOTICE) 和 [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES.md)。
