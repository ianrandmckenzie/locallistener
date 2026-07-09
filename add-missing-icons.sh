#!/bin/sh

set -eu

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root_dir=${1:-$script_dir}
icons_dir="$root_dir/public/icons"

reference_dir=
for candidate in "$icons_dir"/blank-icons-set "$icons_dir"/blank-icon-set; do
  if [ -d "$candidate" ]; then
    reference_dir=$candidate
    break
  fi
done

source_dir=${FONT_AWESOME_SOURCE_DIR:-}
if [ -z "$source_dir" ]; then
  source_dir=$(find "$HOME/Documents" -type d -path "$HOME/Documents/fontawesome-pro-*-web/svgs" -print | awk 'NR==1 { print; exit }')
fi

if [ ! -d "$reference_dir" ]; then
  printf 'Reference icon set not found: %s\n' "$icons_dir/blank-icons-set" >&2
  printf 'Fallback reference icon set not found: %s\n' "$icons_dir/blank-icon-set" >&2
  exit 1
fi

if [ -z "$source_dir" ] || [ ! -d "$source_dir" ]; then
  printf 'Font Awesome source directory not found under %s\n' "$HOME/Documents/fontawesome-pro-*-web/svgs" >&2
  printf 'Set FONT_AWESOME_SOURCE_DIR to the matching .../svgs folder if it lives elsewhere.\n' >&2
  exit 1
fi

allowlist_file=$(mktemp)
trap 'rm -f "$allowlist_file"' EXIT HUP INT TERM

for reference_icon in "$reference_dir"/*; do
  [ -f "$reference_icon" ] || continue
  basename "$reference_icon" >> "$allowlist_file"
done

for icon_folder in "$icons_dir"/*; do
  [ -d "$icon_folder" ] || continue

  if [ "$icon_folder" = "$reference_dir" ]; then
    continue
  fi

  folder_name=$(basename "$icon_folder")

  while IFS= read -r icon_name; do
    [ -n "$icon_name" ] || continue

    icon_file="$icon_folder/$icon_name"
    if [ -f "$icon_file" ]; then
      continue
    fi

    source_icon="$source_dir/$folder_name/$icon_name"
    if [ -f "$source_icon" ]; then
      cp -- "$source_icon" "$icon_file"
      printf 'Copied %s -> %s\n' "$source_icon" "$icon_file"
    else
      printf 'Missing source icon: %s\n' "$source_icon" >&2
      exit 1
    fi
  done < "$allowlist_file"
done
