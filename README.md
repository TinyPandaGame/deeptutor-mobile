<p align="center">
  <img src="assets/app-icon.png" width="96" alt="DeepTutor Mobile 图标" />
</p>

<h1 align="center">DeepTutor Mobile</h1>

<p align="center"><strong>在手机和平板上使用自己的 DeepTutor。</strong></p>

<p align="center">
  面向自托管 DeepTutor 的非官方开源 Android / iOS 客户端。<br />
  简体中文界面，支持每日一课、互动板书、拍照提问、资料阅读和错题整理。
</p>

<p align="center">
  <a href="#下载与安装">下载与安装</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#主要功能">主要功能</a> ·
  <a href="https://github.com/TinyPandaGame/deeptutor-mobile/issues">问题反馈</a>
</p>

<p align="center">
  <img src="docs/images/mobile-preview.png" width="800" alt="学习首页、资料阅读与错题本的界面示意，使用示例数据" />
</p>

## 下载与安装

| 平台 | 下载 | 安装方式 |
| --- | --- | --- |
| Android | [**0.4.10 APK（ARM64）**](https://github.com/TinyPandaGame/deeptutor-mobile/releases/download/v0.4.10/deeptutor-mobile-0.4.10-arm64-v8a.apk) | 直接安装，旧版可在「我的 → 设置 → 应用更新」下载完整 APK |
| iOS | [0.3.2 Xcode 工程](https://github.com/TinyPandaGame/deeptutor-mobile/releases/download/v0.3.2/deeptutor-mobile-0.3.2-ios-project.zip) | 在 Mac 上按[构建指南](docs/build.md)自行构建和签名 |

Android 0.4.10 适配 DeepTutor 1.7.7，保留 1.7.4 兼容。应用内版本为 0.4.10，系统设置可能显示原生版本 0.4.9。[查看本次更新](docs/releases/0.4.10.md)。iOS 目前暂无公开的可直接安装 IPA。

[发行记录](https://github.com/TinyPandaGame/deeptutor-mobile/releases) · [版本兼容说明](docs/compatibility.md)

## 快速开始

客户端需要连接自己部署的 [DeepTutor](https://github.com/HKUDS/DeepTutor) 服务。

1. 在[自己的电脑](docs/connect-computer.md)或[服务器](docs/connect-server.md)上安装并启动 DeepTutor。
2. 打开 App，选择「我的电脑」或「我的服务器」，输入服务地址。Android 也可使用[离线二维码工具](https://github.com/TinyPandaGame/deeptutor-mobile/releases/download/v0.4.10/connect-qr.html)扫码填写。
3. 按服务设置登录，开始学习。

局域网连接请填写电脑的局域网地址。公网部署须使用 HTTPS 并启用账号认证。

## 主要功能

- **每日一课**。跟着人教版二、四年级数学上下册的单元练习，或沿 7 条知识链学习。可以直接作答，也可以看分步图解、补习基础再回到原题。
- **互动板书**。在手机或平板上手写、画图、双指移动缩放。遇到问题可以框选一部分，预览后交给老师讲解。
- **学习对话**。文字或拍照提问、流式讲解、互动答题，接续同一账号和工作区内的任务。
- **阅读与精通学习**。阅读 PDF 原页、查看原文提示、完成测验、编辑教材章节。
- **错题本**。拍照或选图录题，校对后连同原图保存，支持搜索、编辑和复习。
- **学习资料与笔记**。管理知识库，收藏学习内容，导出和分享笔记。

照片识别与板书附图提问需要支持图片输入的模型，朗读需要服务端配置语音。每日一课的进度和笔迹保存在本机。个人 API Key 管理及彻底删除对话时保留错题照片需安装[可选服务端扩展](server/README.md)。完整支持范围见[功能对应表](docs/feature-coverage.md)。

## 开发与贡献

| 文档 | 内容 |
| --- | --- |
| [开发与构建](docs/build.md) | 环境准备、Android / iOS 构建 |
| [验证记录](docs/validation.md) | 测试范围与设备验证状态 |
| [安全审计](docs/security-review.md) | 连接、认证与隐私保护 |
| [更新说明](docs/updates.md) | 应用更新与发行机制 |

欢迎通过 [Issues](https://github.com/TinyPandaGame/deeptutor-mobile/issues) 反馈问题，或提交 Pull Request 参与改进。

项目采用 [Apache-2.0](LICENSE) 许可证，感谢 [HKUDS/DeepTutor](https://github.com/HKUDS/DeepTutor)。上游归属及第三方许可见 [NOTICE](NOTICE) 与 [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES.md)。
