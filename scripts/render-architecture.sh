#!/bin/sh
set -eu

script_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
diagram_dir="$script_dir/../docs/diagrams"

render() {
  output=$1
  canvas=$2
  ink=$3
  border=$4
  surface=$5
  primary=$6
  primary_border=$7
  data=$8
  edge=$9

  for format in svg png; do
    sed -e "s/@CANVAS@/$canvas/g" \
        -e "s/@INK@/$ink/g" \
        -e "s/@BORDER@/$border/g" \
        -e "s/@SURFACE@/$surface/g" \
        -e "s/@PRIMARY@/$primary/g" \
        -e "s/@PRIMARY_BORDER@/$primary_border/g" \
        -e "s/@DATA@/$data/g" \
        -e "s/@EDGE@/$edge/g" \
        "$diagram_dir/architecture.dot" \
      | dot -T"$format" -Gdpi=144 -o "$diagram_dir/$output.$format"
  done
}

render architecture '#f8fafc' '#0f172a' '#64748b' '#ffffff' '#dbeafe' '#2563eb' '#e6f5ef' '#475569'
render architecture-dark '#0f172a' '#f1f5f9' '#94a3b8' '#1e293b' '#1e3a5f' '#93c5fd' '#193c37' '#cbd5e1'
