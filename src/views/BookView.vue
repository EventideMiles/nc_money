<template>
  <NcAppContent>
    <div class="m-8">
      <div class="mb-6 flex flex-wrap items-end gap-3">
        <label class="flex flex-col">
          {{ t('money', 'From') }}
          <input
            v-model="fromDate"
            type="date"
            class="border border-solid border-border bg-main-background text-main-text"
          />
        </label>
        <label class="flex flex-col">
          {{ t('money', 'To') }}
          <input
            v-model="toDate"
            type="date"
            class="border border-solid border-border bg-main-background text-main-text"
          />
        </label>
        <NcButton
          :disabled="isDownloading"
          @click="handleDownloadLedger"
        >
          {{ t('money', 'Download ledger CSV') }}
        </NcButton>
      </div>

      <Chart :title="t('money', 'Equity')">
        <LineChart :data="equityLineChartData" />
      </Chart>

      <Chart :title="`${t('money', 'Assets')}/${t('money', 'Liabilities')}`">
        <LineChart :data="assetsLiabilitiesLineChartData" />
      </Chart>
    </div>
  </NcAppContent>
</template>

<script setup lang="ts">
  import colors from 'tailwindcss/colors';

  import { computed, ref } from 'vue';

  import { showError } from '@nextcloud/dialogs';
  import { translate as t } from '@nextcloud/l10n';

  import { useAccountStore } from '../stores/accountStore';
  import { AccountTypeType } from '../stores/accountTypeStore';
  import { useReportApiService } from '../services/reportApiService';

  import { NcAppContent, NcButton } from '@nextcloud/vue';

  import LineChart, {
    type Data as LineChartData
  } from '../components/charts/LineChart.vue';

  import Chart from '../components/dashboard/ChartComponent.vue';

  import { GraphDataUtils } from '../utils/graphDataUtils';

  const accountStore = useAccountStore();
  const reportApiService = useReportApiService();

  const props = defineProps({
    bookId: {
      type: Number,
      required: true
    }
  });

  const currentYear = new Date().getFullYear();
  const fromDate = ref(`${currentYear}-01-01`);
  const toDate = ref(`${currentYear}-12-31`);
  const isDownloading = ref(false);

  async function handleDownloadLedger(): Promise<void> {
    isDownloading.value = true;
    try {
      const effectiveFromDate = fromDate.value || `${currentYear}-01-01`;
      const effectiveToDate = toDate.value || `${currentYear}-12-31`;
      const blob = await reportApiService.getLedgerCsv(
        props.bookId,
        effectiveFromDate,
        effectiveToDate
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `money-ledger-book-${props.bookId}-${effectiveFromDate}-${effectiveToDate}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      showError(t('money', 'Failed to download ledger export'));
    } finally {
      isDownloading.value = false;
    }
  }

  const equityLineChartData = computed((): LineChartData => {
    const data = GraphDataUtils.createBarGraphData({
      callback: (date) => {
        return (
          accountStore.getBalanceByType({
            bookId: props.bookId,
            accountType: AccountTypeType.ASSET,
            year: date.year(),
            month: date.month() + 1
          }).value +
          accountStore.getBalanceByType({
            bookId: props.bookId,
            accountType: AccountTypeType.LIABILITY,
            year: date.year(),
            month: date.month() + 1
          }).value
        );
      }
    });

    return {
      labels: data.map((d) => d.label),
      datasets: [
        {
          values: data.map((d) => d.value)
        }
      ]
    };
  });

  const assetsLiabilitiesLineChartData = computed((): LineChartData => {
    const assetsData = GraphDataUtils.createBarGraphData({
      callback: (date) => {
        return accountStore.getBalanceByType({
          bookId: props.bookId,
          accountType: AccountTypeType.ASSET,
          year: date.year(),
          month: date.month() + 1
        }).value;
      }
    });

    const liabilitiesData = GraphDataUtils.createBarGraphData({
      callback: (date) => {
        return accountStore.getBalanceByType({
          bookId: props.bookId,
          accountType: AccountTypeType.LIABILITY,
          year: date.year(),
          month: date.month() + 1
        }).value;
      }
    });

    return {
      labels: assetsData.map((d) => d.label),
      datasets: [
        {
          values: assetsData.map((d) => d.value),
          color: colors.lime[500]
        },
        {
          values: liabilitiesData.map((d) => d.value),
          color: colors.orange[500]
        }
      ]
    };
  });
</script>
