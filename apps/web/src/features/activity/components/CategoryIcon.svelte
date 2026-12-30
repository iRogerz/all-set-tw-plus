<script module lang="ts">
  import {
    ArrowLeftRight,
    BusFront,
    ChartNoAxesCombined,
    CircleEllipsis,
    Coins,
    Gift,
    GraduationCap,
    HandHeart,
    HeartPulse,
    House,
    Laptop,
    Lightbulb,
    ReceiptText,
    ShieldCheck,
    ShoppingBag,
    Tag,
    Ticket,
    Utensils,
    Wallet,
    BadgePercent,
  } from "@lucide/svelte";
  import { activityCategoryColor } from "../model/chart";

  const glyphs = new Map<string, typeof Tag>([
    ["food", Utensils],
    ["housing", House],
    ["transport", BusFront],
    ["shopping", ShoppingBag],
    ["utilities", Lightbulb],
    ["software", Laptop],
    ["health", HeartPulse],
    ["entertainment", Ticket],
    ["education", GraduationCap],
    ["insurance", ShieldCheck],
    ["investment", ChartNoAxesCombined],
    ["salary", Wallet],
    ["reward", Gift],
    ["other-income", Coins],
    ["transfer", ArrowLeftRight],
    ["tax", ReceiptText],
    ["fee", BadgePercent],
    ["donation", HandHeart],
    ["plus-misc", CircleEllipsis],
    ["plus-cash", Wallet],
    ["other", CircleEllipsis],
  ]);
</script>

<script lang="ts">
  let { categoryId, color }: { categoryId?: string; color?: string } = $props();
  const Glyph = $derived(glyphs.get(categoryId ?? "") ?? Tag);
</script>

<span
  aria-hidden="true"
  class="grid shrink-0 place-items-center rounded-full size-9 text-white"
  style:background-color={color ?? activityCategoryColor(categoryId)}
>
  <Glyph
    class="size-5"
    strokeWidth={2.35}
    fill="currentColor"
    fill-opacity=".2"
  />
</span>
