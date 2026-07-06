<script>
  /**
   * Renders one of the icons in public/icons/<set>/. The active set comes
   * from the theme (Settings → Appearance → Icon type), and the artwork is
   * applied as a CSS mask so themes can tint it via --color-icon.
   */
  import { theme } from '../lib/stores/settings.js';

  let { name, size = 20, label = '', class: className = '' } = $props();
  let iconPath = $derived(
    `/icons/${$theme.iconSet}/${encodeURIComponent(name)}.svg`
  );
</script>

<span
  role={label ? 'img' : undefined}
  aria-label={label || undefined}
  aria-hidden={label ? undefined : 'true'}
  title={label || undefined}
  class="icon inline-block shrink-0 align-middle {className}"
  style={`width:${size}px;height:${size}px;--icon-url:url('${iconPath}');color:var(--color-icon, currentColor)`}
></span>
