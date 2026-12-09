import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import {
  INDUSTRIAL_HUD_TOKENS,
  TwinHeader,
  TwinPanel,
  TwinScreenLayout,
  TwinStatusTag,
  tokensToCssVars,
  type TwinPanelVariant,
  type TwinStatusKind,
} from '@twin-ui'

describe('TwinUI Industrial HUD Tokens', () => {
  it('exposes locked baseline Industrial HUD colors and geometry', () => {
    expect(INDUSTRIAL_HUD_TOKENS.theme).toBe('industrial-hud')
    expect(INDUSTRIAL_HUD_TOKENS.colors.canvas).toBe('#0B1220')
    expect(INDUSTRIAL_HUD_TOKENS.colors.accent).toBe('#00D8FF')
    expect(INDUSTRIAL_HUD_TOKENS.geometry.radiusPx).toBe(0)
    expect(INDUSTRIAL_HUD_TOKENS.geometry.cutCornerPx).toBeGreaterThanOrEqual(6)

    const cssVars = tokensToCssVars()
    expect(cssVars['--twin-color-accent']).toBe('#00D8FF')
    expect(cssVars['--twin-radius']).toBe('0px')
  })
})

describe('TwinStatusTag', () => {
  const kinds: TwinStatusKind[] = ['normal', 'warning', 'danger', 'offline', 'unknown', 'demo']

  it.each(kinds)('renders explicit semantic label and icon for status "%s"', (status) => {
    const wrapper = mount(TwinStatusTag, { props: { status } })
    expect(wrapper.attributes('data-status')).toBe(status)
    expect(wrapper.find('.twin-status-tag__label').text().trim().length).toBeGreaterThan(0)
    expect(wrapper.find('svg').exists()).toBe(true)
  })

  it('never labels unknown status as normal', () => {
    const wrapper = mount(TwinStatusTag, { props: { status: 'unknown' } })
    expect(wrapper.text()).not.toContain('正常')
    expect(wrapper.text()).toContain('未知')
  })
})

describe('TwinHeader', () => {
  it('renders platform title, subtitle, timestamp, status tag and slots', () => {
    const wrapper = mount(TwinHeader, {
      props: {
        title: '黄河上游智慧水库数字孪生平台',
        subtitle: '流域综合态势',
        timestamp: '2026.11.30 20:00:00',
        status: 'demo',
        statusLabel: 'P0 框架验证',
      },
      slots: {
        left: '<button data-test="left-slot">返回</button>',
        actions: '<button data-test="action-slot">Studio</button>',
      },
    })

    expect(wrapper.find('h1').text()).toBe('黄河上游智慧水库数字孪生平台')
    expect(wrapper.text()).toContain('流域综合态势')
    expect(wrapper.text()).toContain('2026.11.30 20:00:00')
    expect(wrapper.text()).toContain('P0 框架验证')
    expect(wrapper.find('[data-test="left-slot"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="action-slot"]').exists()).toBe(true)
  })
})

describe('TwinPanel', () => {
  const variants: TwinPanelVariant[] = ['standard', 'highlight', 'structural', 'overlay']

  it.each(variants)('renders variant "%s" with real SVG chamfer frame and content slot', (variant) => {
    const wrapper = mount(TwinPanel, {
      props: {
        title: '测试工业面板',
        variant,
        cutCorner: 10,
      },
      slots: {
        default: '<div data-test="body">内容区</div>',
        footer: '<span data-test="footer">页脚</span>',
      },
    })

    expect(wrapper.attributes('data-variant')).toBe(variant)
    expect(wrapper.find('svg.twin-panel__frame polygon').exists()).toBe(true)
    expect(wrapper.find('[data-test="body"]').text()).toBe('内容区')
    expect(wrapper.find('[data-test="footer"]').text()).toBe('页脚')
  })

  it('supports accessible collapse toggling via Props/Events', async () => {
    const wrapper = mount(TwinPanel, {
      props: {
        title: '可折叠面板',
        collapsible: true,
        collapsed: false,
      },
      slots: {
        default: '<p>正文</p>',
      },
    })

    const btn = wrapper.find('button.twin-panel__collapse-btn')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('aria-expanded')).toBe('true')

    await btn.trigger('click')
    expect(wrapper.emitted('update:collapsed')).toEqual([[true]])
    expect(wrapper.emitted('toggle')).toEqual([[true]])
  })
})

describe('TwinScreenLayout', () => {
  it('renders symmetric floating slots and toggles left/right sidebars independently', async () => {
    const wrapper = mount(TwinScreenLayout, {
      props: {
        leftCollapsed: false,
        rightCollapsed: false,
      },
      slots: {
        header: '<div data-test="header">Header</div>',
        scene: '<div data-test="scene">Scene</div>',
        left: '<div data-test="left">Left</div>',
        right: '<div data-test="right">Right</div>',
        bottom: '<div data-test="bottom">Bottom</div>',
      },
    })

    expect(wrapper.find('[data-test="header"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="scene"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="left"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="right"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="bottom"]').exists()).toBe(true)

    await wrapper.find('.twin-screen__rail-toggle--left').trigger('click')
    expect(wrapper.emitted('update:leftCollapsed')).toEqual([[true]])

    await wrapper.find('.twin-screen__rail-toggle--right').trigger('click')
    expect(wrapper.emitted('update:rightCollapsed')).toEqual([[true]])
  })
})
