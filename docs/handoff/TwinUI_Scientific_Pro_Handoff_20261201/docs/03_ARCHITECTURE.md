# 03 · 现有代码诊断与非破坏性实施方案

审查对象：`GISERlp/ReservoirTwin`，`feature/p1.1-twinui-visual-polish`，SHA `655d83ae5473ce8702586f6bf6cd5fe69cb473b2`。本次静态只读审查；未独立重跑构建。用户本地若更新先检查差异。

## 当前实际代码

- `themes/tokens.ts`：5 个主题、`TwinDesignTokens`，`light-glass` 展开 `INDUSTRIAL_HUD_TOKENS`，圆角 4、切角 6、面板透明度 0.94，继续继承工业排版与动效；`tokensToCssVars()` 还会为所有模式生成 accent glow，部分 Element Plus 变量未随新主题完整覆盖。
- `themes/useTwinTheme.ts`：document.documentElement 写 `data-twin-theme`、`data-twin-mode`，全局 ref + localStorage `twin-ui-style-config-v1`；`resolveThemeTokens` 统一派生 borderStrong，geometry/opacity overrides 共享；不能靠更换 mode 自动产生另一套组件形态。
- `themes/industrial-hud.css`：`:root` 默认工业变量，包含工业动画、滚动条及 Element Plus 映射；新增浅色 family 时必须隔离，不允许通过大范围全局选择器覆盖 HUD。
- `components/TwinHeader.vue`：2611 行/121 KB 左右，包含 H01–H13 的 SVG 几何、遮罩、滤镜和脉冲；已知报告 TD-01/02 记录大文件与少量 light 全局 selector 风险。不要在这一轮拆解或改变旧几何；新 SP 顶栏走独立渲染器。
- `components/TwinPanel.vue`：已经接入 `TwinPanelFrame`、`TwinSectionTitle`，props 有 frameStyle/titleStyle；默认 frame 依赖旧 variant，CSS 仍有渐变、clip-path、backdrop-filter、扫光。可以共享折叠与插槽逻辑，按 family 选择轻量渲染，不复制状态机。
- `decorations/TwinPanelFrame.vue`、`panelFrames.ts`、`titleStyles.ts`：原 P/T 变体基于工业结构，新增独立 SP 注册。避免使用全局切角覆盖全部组件。
- `charts/chartThemes.ts`：已分离 CT01/02/03，已有 light 判断、图表配色/tooltip/网格/线宽配置；新 family 默认选择 CT03 或 CT02，而非 CT01 live pulse。现有 C01–C16 presets 继续复用。
- `layouts/TwinLayout.vue`：L01–L06 已有 slot；`TwinScreenLayout.vue` 是旧业务壳层。本阶段只改 Studio 组合样板，不迁移正式业务路由。`playground/sections/LayoutsShowcase.vue` 的 lightBackdrop 为独立布景开关，当前 CSS 仍含网格/渐变，需要新增原创测试地图场景而非强制把地图主题绑定给 UI。
- `registry/styleRegistry.ts` 与 `playground/catalogMeta.ts`：已有样式状态/文档机制；扩展 family、支持主题、兼容性、状态字段；原有 Reviewing 不自动改为 Approved。
- `components/TwinThemeCustomizer.vue`：已有五主题+accent/几何/透明度工坊。新增分层选择与有效组合校验。

## 设计与工程分层

推荐把设计语言 family 与颜色 mode/theme、组件 variant、布局 template、密度 density、motion profile 和场景 backdrop 分开。举例：

```ts
// 拟议契约，不是现有公开 API；实际实现先做兼容性评估
interface TwinStyleProfile {
  family: 'industrial-hud' | 'scientific-pro'
  theme: string // 例如 industrial-hud / scientific-pro-blue；保留旧名称
  density: 'comfortable' | 'compact'
  motion: 'auto' | 'reduced' | 'full'
}
```

第一轮支持现有 5 主题与新增 scientific-pro-blue；`light-glass` 仍为旧工业 family 的浅色兼容方案，不偷偷改变旧配置。未来 Scientific Pro 可以有其他配色，但第一版只实现蓝白。不同 family 不必支持所有 mode；不生成未定义的自由交叉组合。主题工坊明确展示当前 family；选择不支持的 variant 必须有明确禁用提示或可预期的 fallback（记录原选择，不丢失返回 HUD 的设置）。

### 建议增量结构

```text
src/twin-ui/
  themes/
    tokens.ts                    # 保留旧主题与出口，兼容扩展
    useTwinTheme.ts              # 兼容旧 useTwinTheme，增加可作用域解析
    scientific-pro.tokens.ts     # 由候选 JSON 转为经过类型校验的 TS
    scientific-pro.css           # 只作用于明确 family 边界
  registry/
    styleRegistry.ts             # 扩展 family metadata
    scientificProVariants.ts
  components/
    TwinHeader.vue                # 旧对外 API 保护；可增薄适配层
    header/ScientificHeader.vue   # 新的轻量渲染器，纯 DOM/CSS
    ...                          # 尽量沿用现有行为/事件
  decorations/
    ScientificPanelFrame.vue     # 可选独立渲染子组件
    ...
  charts/chartThemes.ts
  index.ts
src/playground/
  ...                            # family selector + SP 真实组件示例
```

上述名称只是建议。为保护 TwinHeader，可以先通过独立 `ScientificHeader` 导出并在 Studio facade 统一使用，或经过回归验证后由 `TwinHeader` 按 family 渲染；不能修改旧 H 样式行为，也不能另写 13 套对应浅色 SVG。正式发布前统一稳定接口，暂不做大规模代码迁移。

### 样式隔离与状态

- 在根/预览容器设置独立 `data-twin-family`，或提供 scoped provider；新 CSS 只命中新 family。根级旧模式继续工作。不能仅靠全局 `:root` 重写所有组件。
- Studio 同屏比较时不同容器需要各自变量；若实现 scoped provider，图表 canvas 和 Teleport 到 body 的弹层须获取正确作用域配置。Element Plus dropdown/tooltip 使用经验证的挂载容器或类名与 theme tokens，不泄漏到另一预览实例。
- CSS 和 ECharts 从同一语义 token 解析（图表分类 palette 可独立），避免 CSS 改了图表没改；仅改数据不重建实例。现有 `@twin-ui` 导出保持兼容。
- localStorage 旧 v1 数据读入需验证 theme/geometry/opacity/accent，新增字段可版本化，未知值安全回退；只在明确操作时持久化。主题切换保存各 family 的选中样式，恢复旧用户设置。
- 支持显式优先级：组件合法 props > family 样式默认 > theme tokens > 安全默认；不要为了新 family 重复业务 logic。对于旧组件传入 `variant` 要保持原效果，新 family 的隐式默认只在对应 provider/配置生效。
- 独立可测试的视觉渲染器；交互、数据契约、选中状态、折叠、rAF 播放和事件不重复。
- TwinUI 继续零业务 API/store/引擎导入，保留双主路由与 dev-only Studio，生产构建排除 Studio。新增依赖需明确必要性/许可；本轮无新增依赖也可完成。

## 验收中的工程风险

当前 P1.1 `KNOWN_ISSUES.md` 记录长时 soak、Firefox/Safari、高 DPR 人工实测未运行。此轮不能把它们直接标 PASS；至少运行已有 Chromium 回归并记录高 DPR 模拟检查、关键 UI 对比、资源清理。若无法覆盖其它浏览器/设备标 NOT_RUN。保留原 13 顶栏、6 布局、16 图表、5 主题和全部 P1.1 已完成能力；不得未经确认移除任何候选样式。
