<script>
  /**
   * Renders one of the icons in public/icons/<set>/. The active set comes
   * from the theme (Settings → Appearance → Icon type), and the artwork is
   * applied as a CSS mask so themes can tint it via --color-icon.
   */
  import { ICON_SVGS } from '../lib/generated/iconSvgs.js';
  import { theme } from '../lib/stores/settings.js';

  let { name, size = 20, label = '', class: className = '' } = $props();
  let svg = $derived(ICON_SVGS[$theme.iconSet]?.[name] ?? '');
</script>

<span
  role={label ? 'img' : undefined}
  aria-label={label || undefined}
  aria-hidden={label ? undefined : 'true'}
  title={label || undefined}
  class="icon inline-block shrink-0 align-middle {className}"
  style="width:{size}px;height:{size}px;color:var(--color-icon, currentColor)"
>{@html svg}</span>
