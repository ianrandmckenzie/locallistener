#!/bin/sh

set -eu

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root_dir=${1:-$script_dir}
icons_dir="$root_dir/public/icons"
reference_dir="$icons_dir/blank-icon-set"

if [ ! -d "$reference_dir" ]; then
  printf 'Reference icon set not found: %s\n' "$reference_dir" >&2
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

  if [ "$(basename "$icon_folder")" = "blank-icon-set" ]; then
    continue
  fi

  for icon_file in "$icon_folder"/*; do
    [ -f "$icon_file" ] || continue

    icon_name=$(basename "$icon_file")
    if ! grep -qxF "$icon_name" "$allowlist_file"; then
      rm -f -- "$icon_file"
      printf 'Deleted %s\n' "$icon_file"
    fi
  done
done
