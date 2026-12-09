<script setup lang="ts">
import { computed, ref } from 'vue'
import { TwinButton, TwinCalloutLabel, TwinFloatingInfoCard, TwinSpatialMarker } from '@twin-ui'
import { findComponentEntry, getCategoryComponents } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'

export interface ScientificSpatialViewProps {
  componentSlug?: string
}

const props = defineProps<ScientificSpatialViewProps>()

const emit = defineEmits<{
  'navigate-overview': []
  'select-component': [slug: string]
}>()

const categoryItems = computed(() => getCategoryComponents('scientific-pro', 'spatial'))
const activeSlug = computed(() => {
  const valid = categoryItems.value.some((c) => c.slug === props.componentSlug)
  return valid && props.componentSlug ? props.componentSlug : 'twin-spatial-marker'
})
const entry = computed(() => findComponentEntry('scientific-pro', 'spatial', activeSlug.value)!)

const cardVisible = ref(true)
const selectedMarker = ref<'HYD-01' | 'WET-02'>('HYD-01')
</script>

<template>
  <div class="sp-subcat-wrap" data-testid="sp-tab-gis">
    <div class="subcat-pills">
      <button
        v-for="item in categoryItems"
        :key="item.slug"
        type="button"
        class="subcat-pill"
        :class="{ 'subcat-pill--active': activeSlug === item.slug }"
        @click="emit('select-component', item.slug)"
      >
        {{ item.name }}
      </button>
    </div>

    <ComponentDetailLayout :entry="entry" @navigate-overview="emit('navigate-overview')">
      <div class="sp-map-float-test">
        <div class="sp-map-float-test__bg sp-map-float-test__bg--light sp-spatial-strip">
          <TwinSpatialMarker
            label="HYD-01"
            :value="2594.6"
            unit="m"
            status="normal"
            :pulse="false"
            :selected="selectedMarker === 'HYD-01'"
            @select="selectedMarker = 'HYD-01'"
          />
          <TwinCalloutLabel title="上游水文站" :value="2594.6" unit="m" status="normal" status-label="正常" />
        </div>

        <div class="sp-map-float-test__bg sp-map-float-test__bg--dark sp-spatial-strip">
          <TwinSpatialMarker
            label="WET-02"
            :value="68.4"
            unit="%"
            status="warning"
            :pulse="false"
            :selected="selectedMarker === 'WET-02'"
            @select="selectedMarker = 'WET-02'"
          />
          <TwinFloatingInfoCard
            v-if="cardVisible"
            title="示例湿地站 WET-02"
            subtitle="暗底图可读性测试"
            status="warning"
            status-label="关注"
            :rows="[
              { label: '含水率', value: 68.4, unit: '%' },
              { label: '电导率', value: null, unit: 'μS/cm' },
            ]"
            width="288px"
            @close="cardVisible = false"
          />
          <TwinButton v-else variant="sp-outline" size="sm" @click="cardVisible = true">重新打开浮窗</TwinButton>
        </div>
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.sp-subcat-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.subcat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.subcat-pill {
  height: 30px;
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  color: #475569;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}

.subcat-pill--active {
  background: #e8f0fc;
  border-color: #245db5;
  color: #245db5;
  font-weight: 600;
}

.sp-map-float-test {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.sp-map-float-test__bg {
  padding: 16px;
  border-radius: 6px;
  border: 1px solid #dde2e8;
}

.sp-map-float-test__bg--light {
  background: linear-gradient(135deg, #e7edf5 0%, #dbe5f0 100%);
}

.sp-map-float-test__bg--dark {
  background: linear-gradient(135deg, #16202e 0%, #24364e 100%);
}

.sp-spatial-strip {
  min-height: 170px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-around;
  gap: 14px;
}

@media (max-width: 1080px) {
  .sp-map-float-test {
    grid-template-columns: 1fr;
  }
}
</style>
