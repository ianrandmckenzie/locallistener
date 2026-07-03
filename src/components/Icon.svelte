<script>
  /**
   * Renders one of the icons in public/icons/duotone-sharp-light/.
   * The files are placeholders (blank SVGs) pending FontAwesome Pro assets —
   * every icon usage in the app should go through this component so the
   * real artwork can be dropped in later without touching markup.
   */
  let { name, size = 20, label = '', class: className = '' } = $props();
</script>

<img
  src="/icons/duotone-sharp-light/{name}.svg"
  alt={label}
  aria-hidden={label ? undefined : 'true'}
  width={size}
  height={size}
  class="inline-block shrink-0 {className}"
/>
