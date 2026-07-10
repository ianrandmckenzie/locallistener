<script>
  /**
   * Renders stored artwork (a webp Blob, or raw bytes on WebKit fallback)
   * as a square thumbnail, managing the object URL lifecycle.
   */
  let { blob, alt = '', size = 40, class: className = '' } = $props();

  let url = $state('');

  $effect(() => {
    if (!blob) {
      url = '';
      return;
    }
    if (typeof blob === 'string') {
      url = blob;
      return;
    }

    const objectUrl = URL.createObjectURL(
      blob instanceof Blob ? blob : new Blob([blob])
    );
    url = objectUrl;
    return () => URL.revokeObjectURL(objectUrl);
  });
</script>

{#if url}
  <img
    src={url}
    {alt}
    width={size}
    height={size}
    class="object-cover {className}"
    style="width:{size}px;height:{size}px"
  />
{/if}
