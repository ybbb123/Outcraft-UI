<script setup>
import { ref } from "vue";
const enabled=ref(false);
</script>
<template><USwitch v-model="enabled" label="Email notifications" /></template>
