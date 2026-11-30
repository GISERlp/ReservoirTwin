# P3 — 动效与切换实验室（须 P2 Gate）

按 docs/03 的 M01–M08 逐项实现并在 Studio 提供单独播放、禁用、快速切换测试。CSS/Vue Transition 优先，GSAP只用于必要的时间线。统一 duration/easing/reduced-motion tokens，使用 transform/opacity，防止全屏不停重绘。用真实 DOM 和占位场景验证加载/失败/回退、取消前序动画、左右栏折叠、模式切换、数字更新、时间轴，场景转场仅为 UI 层过渡，不声称真实相机配准。

验证连续切换≥20次、快速连续触发、后台暂停、关闭动效、图表 resize 与清理。记录实际浏览器性能数据、可见动画录像与问题清单，目标设备未测标 NOT_RUN。完成 Gate 后 STOP。
