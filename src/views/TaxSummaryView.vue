<template>
  <NcAppContent>
    <div
      class="mx-auto flex h-[calc(100vh-50px)] flex-col overflow-scroll lg:container"
    >
      <div
        :class="[
          'mb-5 mt-8 flex flex-wrap items-center justify-between gap-3',
          'border-b border-solid border-border-dark pb-3'
        ]"
      >
        <div class="text-xl text-border-dark">
          {{ t('money', 'Schedule C summary') }}
        </div>
        <div
          v-if="!isEmptyBook"
          class="flex flex-wrap items-center gap-3"
        >
          <label class="flex items-center gap-2">
            {{ t('money', 'Year') }}
            <select
              v-model.number="selectedYear"
              :class="[
                'border border-solid border-border bg-main-background text-main-text',
                'hover:border-primary-element focus:border-primary-element'
              ]"
            >
              <option
                v-for="year in availableYears"
                :key="year"
                :value="year"
              >
                {{ year }}
              </option>
            </select>
          </label>
          <NcButton @click="handleDownloadSummaryCsv">
            {{ t('money', 'Download summary CSV') }}
          </NcButton>
        </div>
      </div>

      <NcEmptyContent
        v-if="isEmptyBook"
        :name="t('money', 'No accounts in this book')"
        :description="
          t(
            'money',
            'Create accounts and record transactions before building a Schedule C summary.'
          )
        "
      >
        <template #icon>
          <NcIconSvgWrapper :path="mdiCalculatorVariantOutline" />
        </template>
      </NcEmptyContent>

      <div
        v-else
        class="flex flex-col gap-5 pb-8"
      >
        <p class="text-sm">
          {{
            t(
              'money',
              'Payments recorded in the app — not a computation of tax owed'
            )
          }}
        </p>

        <section>
          <h2 class="mb-2 text-lg">
            {{ t('money', 'Income') }}
          </h2>
          <div
            v-if="!summary.incomeLines.length"
            class="mb-2 text-sm"
          >
            {{ t('money', 'No income recorded for this year') }}
          </div>
          <div
            v-for="category in summary.incomeLines"
            :key="category.categoryId"
            class="mb-2"
          >
            <div class="flex justify-between font-semibold">
              <span>{{ category.label }}</span>
              <CurrencyText
                :value="category.total"
                :inverted-value="true"
              />
            </div>
            <div
              v-for="account in category.accounts"
              :key="account.id"
              class="flex justify-between pl-4 text-sm"
            >
              <span>{{ account.name }}</span>
              <CurrencyText
                :value="account.value"
                :inverted-value="true"
              />
            </div>
          </div>
          <div
            class="mt-2 flex justify-between border-t border-solid border-border pt-1 font-bold"
          >
            <span>{{ t('money', 'Total income') }}</span>
            <CurrencyText
              :value="summary.incomeTotal"
              :inverted-value="true"
            />
          </div>
        </section>

        <section>
          <h2 class="mb-2 text-lg">
            {{ t('money', 'Expenses') }}
          </h2>
          <div
            v-if="!summary.expenseLines.length"
            class="mb-2 text-sm"
          >
            {{ t('money', 'No expenses recorded for this year') }}
          </div>
          <div
            v-for="category in summary.expenseLines"
            :key="category.categoryId"
            class="mb-2"
          >
            <div class="flex justify-between font-semibold">
              <span>{{ category.label }}</span>
              <CurrencyText :value="category.total" />
            </div>
            <div
              v-for="account in category.accounts"
              :key="account.id"
              class="flex justify-between pl-4 text-sm"
            >
              <span>{{ account.name }}</span>
              <CurrencyText :value="account.value" />
            </div>
          </div>
          <div
            class="mt-2 flex justify-between border-t border-solid border-border pt-1 font-bold"
          >
            <span>{{ t('money', 'Total expenses') }}</span>
            <CurrencyText :value="summary.expenseTotal" />
          </div>
        </section>

        <div
          class="flex justify-between border-t border-solid border-border pt-2 text-lg font-bold"
        >
          <span>{{ t('money', 'Net profit') }}</span>
          <CurrencyText :value="summary.netProfit" />
        </div>

        <section>
          <h2 class="mb-2 text-lg">
            {{ t('money', 'Excluded from Schedule C') }}
          </h2>
          <p class="mb-2 text-sm">
            {{
              t(
                'money',
                'Draws, estimated tax payments and sales tax payable are listed here but never included in net profit.'
              )
            }}
          </p>
          <div
            v-if="!summary.excluded.length"
            class="text-sm"
          >
            {{ t('money', 'No excluded accounts') }}
          </div>
          <div
            v-for="category in summary.excluded"
            :key="category.categoryId"
            class="mb-2"
          >
            <div class="flex justify-between font-semibold">
              <span>{{ category.label }}</span>
              <CurrencyText :value="category.total" />
            </div>
            <div
              v-for="account in category.accounts"
              :key="account.id"
              class="flex justify-between pl-4 text-sm"
            >
              <span>{{ account.name }}</span>
              <CurrencyText :value="account.value" />
            </div>
          </div>
        </section>

        <section
          v-if="summary.uncategorized.length"
          class="rounded border border-solid border-[var(--color-warning)] p-3"
        >
          <h2 class="mb-2 text-lg">
            {{ t('money', 'Uncategorized') }}
          </h2>
          <p class="mb-2 text-sm">
            {{
              t(
                'money',
                'Uncategorized accounts count in net profit but are not mapped to a Schedule C line.'
              )
            }}
            {{ t('money', 'Set a tax category to map them.') }}
          </p>
          <div
            v-for="category in summary.uncategorized"
            :key="category.categoryId"
            class="mb-2"
          >
            <div class="flex justify-between font-semibold">
              <span>{{ category.label }}</span>
              <CurrencyText :value="category.total" />
            </div>
            <div
              v-for="account in category.accounts"
              :key="account.id"
              class="flex justify-between pl-4 text-sm"
            >
              <span>{{ account.name }}</span>
              <CurrencyText :value="account.value" />
            </div>
          </div>
        </section>

        <section v-if="summary.balanceSheet.length">
          <h2 class="mb-2 text-lg">
            {{ t('money', 'Balance sheet accounts') }}
          </h2>
          <p class="mb-2 text-sm">
            {{ t('money', 'Not included in net profit') }}
          </p>
          <div
            v-for="category in summary.balanceSheet"
            :key="category.categoryId"
            class="mb-2"
          >
            <div class="flex justify-between font-semibold">
              <span>{{ category.label }}</span>
              <CurrencyText :value="category.total" />
            </div>
            <div
              v-for="account in category.accounts"
              :key="account.id"
              class="flex justify-between pl-4 text-sm"
            >
              <span>{{ account.name }}</span>
              <CurrencyText :value="account.value" />
            </div>
          </div>
        </section>
      </div>
    </div>
  </NcAppContent>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue';

  import { showError } from '@nextcloud/dialogs';
  import { translate as t } from '@nextcloud/l10n';

  import {
    NcAppContent,
    NcButton,
    NcEmptyContent,
    NcIconSvgWrapper
  } from '@nextcloud/vue';

  import { mdiCalculatorVariantOutline } from '@mdi/js';

  import { useAccountStore } from '../stores/accountStore';

  import CurrencyText from '../components/CurrencyText.vue';

  import {
    buildTaxSummaryCsv,
    summarizeTaxCategories
  } from '../utils/taxSummary';

  const accountStore = useAccountStore();

  const props = defineProps({
    bookId: {
      type: Number,
      required: true
    }
  });

  const currentYear = new Date().getFullYear();
  const selectedYear = ref(currentYear);

  const bookAccounts = computed(() => {
    return accountStore.getByBookId(props.bookId);
  });

  const isEmptyBook = computed(() => {
    return bookAccounts.value.length === 0;
  });

  const availableYears = computed((): Array<number> => {
    const years = new Set<number>([currentYear]);

    for (const account of bookAccounts.value) {
      for (const key of Object.keys(account.stats ?? {})) {
        const year = Number(key);
        if (Number.isFinite(year)) years.add(year);
      }
    }

    return Array.from(years).sort((a, b) => b - a);
  });

  const summary = computed(() => {
    return summarizeTaxCategories(
      bookAccounts.value,
      props.bookId,
      selectedYear.value
    );
  });

  function handleDownloadSummaryCsv(): void {
    try {
      const blob = new Blob([buildTaxSummaryCsv(summary.value)], {
        type: 'text/csv;charset=utf-8'
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `money-tax-summary-book-${props.bookId}-${selectedYear.value}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      showError(t('money', 'Failed to download tax summary'));
    }
  }
</script>
