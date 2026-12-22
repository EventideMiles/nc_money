declare module 'vue-select' {
  import type { Account } from '../stores/accountStore';
  import type { DefineSetupFnComponent, SlotsType } from 'vue';

  const VueSelect: DefineSetupFnComponent<
    {
      modelValue?: Account | null;
      options?: Array<Account>;
      label?: string;
      disabled?: boolean;
      appendToBody?: boolean;
      filterBy?: (option: Account, label: string, search: string) => boolean;
      placeholder?: string;
    },
    {
      'update:modelValue': [value: Account | null];
    },
    SlotsType<{
      option: Account;
      'selected-option': Account;
      'no-options': { search: string };
    }>
  >;

  export default VueSelect;
}

declare module 'vue-virtual-scroller' {
  import type { Transaction } from '../stores/transactionStore';
  import type { DefineSetupFnComponent, SlotsType } from 'vue';

  type VirtualScrollerItem = {
    id: number;
    transaction: Transaction;
    type?: 'normal' | 'headOfGroup';
  };

  export const DynamicScroller: DefineSetupFnComponent<
    {
      items?: Array<VirtualScrollerItem>;
      minItemSize?: number | string;
      emitUpdate?: boolean;
    },
    {
      update: [startIndex: number, endIndex: number];
    },
    SlotsType<{
      default: {
        item: VirtualScrollerItem;
        active: boolean;
        index: number;
      };
      before: Record<string, never>;
      after: Record<string, never>;
    }>
  >;

  export const DynamicScrollerItem: DefineSetupFnComponent<{
    item?: VirtualScrollerItem;
    active?: boolean;
  }>;
}
