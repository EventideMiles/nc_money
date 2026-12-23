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
        <div class="flex items-baseline gap-3">
          <div class="text-xl text-border-dark">
            {{ t('money', 'Schedule C summary') }}
          </div>
          <div
            v-if="!isEmptyBook"
            class="text-sm"
          >
            {{ periodLabel }}
          </div>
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
          <label class="flex items-center gap-2">
            {{ t('money', 'Quarter') }}
            <select
              v-model.number="selectedQuarter"
              :class="[
                'border border-solid border-border bg-main-background text-main-text',
                'hover:border-primary-element focus:border-primary-element'
              ]"
            >
              <option :value="0">{{ t('money', 'Full year') }}</option>
              <option
                v-for="option in quarterOptions"
                :key="option.value"
                :value="option.value"
              >
                {{ option.label }}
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

        <section
          v-if="summary.typeMismatches.length"
          class="rounded border border-solid border-[var(--color-warning)] p-3"
        >
          <h2 class="mb-2 text-lg">
            {{ t('money', 'Account type and tax category do not match') }}
          </h2>
          <p class="mb-2 text-sm">
            {{
              t(
                'money',
                'Accounts are summarized by category section; a mismatched type can swing net profit.'
              )
            }}
          </p>
          <div
            v-for="mismatch in summary.typeMismatches"
            :key="mismatch.accountId"
            class="mb-1"
          >
            <div class="flex justify-between text-sm">
              <span>{{ mismatch.accountName }}</span>
              <span>{{ mismatch.categoryLabel }}</span>
            </div>
          </div>
        </section>

        <section>
          <h2 class="mb-2 text-lg">
            {{ t('money', 'Income') }}
          </h2>
          <div
            v-if="!summary.incomeLines.length"
            class="mb-2 text-sm"
          >
            {{ t('money', 'No income recorded for this period') }}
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
            {{ t('money', 'No expenses recorded for this period') }}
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

        <section>
          <h2 class="mb-2 text-lg">
            {{ t('money', 'Estimated tax payments (recorded)') }}
          </h2>
          <p class="mb-2 text-sm">
            {{
              t(
                'money',
                'Recorded payments only — not a computation of tax owed.'
              )
            }}
          </p>
          <p class="mb-2 text-sm">
            {{
              t('money', 'Cumulative is the recorded balance at period end.')
            }}
          </p>
          <div
            v-if="!summary.estimatedTaxes.length"
            class="text-sm"
          >
            {{ t('money', 'No estimated tax payment accounts') }}
          </div>
          <div
            v-for="subtotal in summary.estimatedTaxes"
            :key="subtotal.categoryId"
            class="mb-3"
          >
            <div class="font-semibold">
              {{ subtotal.label }}
            </div>
            <div
              class="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-4 pl-4 text-sm"
            >
              <span></span>
              <span class="text-right">
                {{ t('money', 'Recorded payments in period') }}
              </span>
              <span class="text-right">
                {{ t('money', 'Cumulative recorded (balance at period end)') }}
              </span>
              <div
                v-for="account in subtotal.accounts"
                :key="account.id"
                class="contents"
              >
                <span>{{ account.name }}</span>
                <CurrencyText :value="account.periodPayments" />
                <CurrencyText :value="account.cumulativeToDate" />
              </div>
              <span class="font-semibold">{{ t('money', 'Total') }}</span>
              <CurrencyText
                class="font-semibold"
                :value="subtotal.periodPayments"
              />
              <CurrencyText
                class="font-semibold"
                :value="subtotal.cumulativeToDate"
              />
            </div>
          </div>
        </section>

        <section>
          <h2 class="mb-2 text-lg">
            {{ t('money', 'Sales tax payable (net)') }}
          </h2>
          <p class="mb-2 text-sm">
            {{
              t(
                'money',
                'Outstanding (collected − remitted to date) at period end and net change in period.'
              )
            }}
          </p>
          <p class="mb-2 text-sm">
            {{
              t(
                'money',
                'Gross collected and remitted splits are not derivable from monthly stats.'
              )
            }}
          </p>
          <div
            v-if="!summary.salesTax"
            class="text-sm"
          >
            {{ t('money', 'No sales tax payable accounts') }}
          </div>
          <div v-else>
            <div class="font-semibold">
              {{ summary.salesTax.label }}
            </div>
            <div
              class="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-4 pl-4 text-sm"
            >
              <span></span>
              <span class="text-right">
                {{ t('money', 'Net change in period') }}
              </span>
              <span class="text-right">
                {{ t('money', 'Outstanding (collected − remitted to date)') }}
              </span>
              <div
                v-for="account in summary.salesTax.accounts"
                :key="account.id"
                class="contents"
              >
                <span>{{ account.name }}</span>
                <CurrencyText :value="account.periodNetChange" />
                <CurrencyText :value="account.outstandingBalance" />
              </div>
              <span class="font-semibold">{{ t('money', 'Total') }}</span>
              <CurrencyText
                class="font-semibold"
                :value="summary.salesTax.periodNetChange"
              />
              <CurrencyText
                class="font-semibold"
                :value="summary.salesTax.outstandingBalance"
              />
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
            v-for="category in uncategorizedGroups"
            :key="category.categoryId"
            class="mb-2"
          >
            <div
              v-if="category.incomeAccounts.length"
              class="mb-2"
            >
              <div class="flex justify-between font-semibold">
                <span>{{ t('money', 'Income') }}</span>
                <CurrencyText
                  :value="category.incomeTotal"
                  :inverted-value="true"
                />
              </div>
              <div
                v-for="account in category.incomeAccounts"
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
              v-if="category.expenseAccounts.length"
              class="mb-2"
            >
              <div class="flex justify-between font-semibold">
                <span>{{ t('money', 'Expenses') }}</span>
                <CurrencyText :value="category.expenseTotal" />
              </div>
              <div
                v-for="account in category.expenseAccounts"
                :key="account.id"
                class="flex justify-between pl-4 text-sm"
              >
                <span>{{ account.name }}</span>
                <CurrencyText :value="account.value" />
              </div>
            </div>
            <div
              v-if="category.balanceSheetAccounts.length"
              class="mb-2"
            >
              <div class="flex justify-between font-semibold">
                <span>{{ t('money', 'Balance sheet / other') }}</span>
                <CurrencyText :value="category.balanceSheetTotal" />
              </div>
              <div
                v-for="account in category.balanceSheetAccounts"
                :key="account.id"
                class="flex justify-between pl-4 text-sm"
              >
                <span>{{ account.name }}</span>
                <CurrencyText :value="account.value" />
              </div>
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
  import { AccountTypeType } from '../stores/accountTypeStore';

  import CurrencyText from '../components/CurrencyText.vue';

  import {
    buildTaxSummaryCsv,
    FULL_YEAR_MONTHS,
    quarterMonths,
    summarizeTaxCategories,
    type TaxSummaryAccount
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
  // 0 means the full year; 1-4 select a calendar quarter.
  const selectedQuarter = ref(0);

  const quarterOptions = [
    { value: 1, label: t('money', 'Q1') },
    { value: 2, label: t('money', 'Q2') },
    { value: 3, label: t('money', 'Q3') },
    { value: 4, label: t('money', 'Q4') }
  ];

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

  const selectedMonths = computed((): Array<number> => {
    return selectedQuarter.value === 0
      ? [...FULL_YEAR_MONTHS]
      : quarterMonths(selectedQuarter.value);
  });

  const periodLabel = computed((): string => {
    if (selectedQuarter.value === 0) {
      return `${selectedYear.value}`;
    }
    const option = quarterOptions.find(
      (entry) => entry.value === selectedQuarter.value
    );
    return `${option?.label ?? ''} ${selectedYear.value}`.trim();
  });

  const summary = computed(() => {
    return summarizeTaxCategories(
      bookAccounts.value,
      props.bookId,
      selectedYear.value,
      selectedMonths.value
    );
  });

  const uncategorizedGroups = computed(() =>
    summary.value.uncategorized.map((category) => {
      const incomeAccounts = category.accounts.filter(
        (account) =>
          accountStore.getById(account.id)?.type === AccountTypeType.INCOME
      );
      const expenseAccounts = category.accounts.filter(
        (account) =>
          accountStore.getById(account.id)?.type === AccountTypeType.EXPENSE
      );
      const balanceSheetAccounts = category.accounts.filter((account) => {
        const type = accountStore.getById(account.id)?.type;
        return (
          type !== AccountTypeType.INCOME && type !== AccountTypeType.EXPENSE
        );
      });
      const sum = (accounts: Array<TaxSummaryAccount>): number =>
        accounts.reduce((total, account) => total + account.value, 0);

      return {
        categoryId: category.categoryId,
        incomeAccounts,
        incomeTotal: sum(incomeAccounts),
        expenseAccounts,
        expenseTotal: sum(expenseAccounts),
        balanceSheetAccounts,
        balanceSheetTotal: sum(balanceSheetAccounts)
      };
    })
  );

  function handleDownloadSummaryCsv(): void {
    try {
      const blob = new Blob([buildTaxSummaryCsv(summary.value)], {
        type: 'text/csv;charset=utf-8'
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const quarterSuffix =
        selectedQuarter.value === 0 ? '' : `-Q${selectedQuarter.value}`;
      link.download = `money-tax-summary-book-${props.bookId}-${selectedYear.value}${quarterSuffix}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      showError(t('money', 'Failed to download tax summary'));
    }
  }
</script>
