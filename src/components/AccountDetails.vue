<template>
  <div class="mx-auto flex h-[calc(100vh-50px)] flex-col lg:container">
    <AccountDetailsHeader
      :account="account"
      :show-shadow="showShadow"
      @account-updated="handleAccountUpdated"
    />
    <TransactionList
      :book-id="bookId"
      :account="account"
      @scroll-state-changed="($event) => (showShadow = !$event)"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, type PropType } from 'vue';

  import { useAccountStore, type Account } from '../stores/accountStore';

  import AccountDetailsHeader from './AccountDetailsHeader.vue';
  import TransactionList from './TransactionList.vue';

  defineProps({
    bookId: {
      type: Number,
      required: true
    },
    account: {
      type: Object as PropType<Account>,
      required: true
    }
  });

  const accountStore = useAccountStore();

  const showShadow = ref(false);

  function handleAccountUpdated(updatedAccount: Account): void {
    const account = accountStore.getById(updatedAccount.id);
    if (!account) return;

    account.name = updatedAccount.name;
    account.description = updatedAccount.description;
    account.extraData = updatedAccount.extraData;
  }
</script>
