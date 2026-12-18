#!/bin/sh
# Loads each table in DATA_TABLES straight into OpenSearch with conductor's upload-es.
# Runs inside the conductor-cli container (busybox sh), from the image's working directory.
#
# DATA_TABLES has one table per line: <name>|<path under /data>
#   <name>   the index is <name>-index, created by setup_indices.sh from
#            configs/opensearch/<name>-mapping.json
#   <path>   one CSV file, or a folder whose *.csv files all share one header
#
# A leading column with an empty header (the row numbers R's write.csv adds) is dropped
# before upload: conductor refuses empty headers, and the column carries no data.
# A file over 250 MB is split into parts of 2,000,000 rows, each with the header.
# setup_indices.sh empties every index first, so each run loads exactly one copy.

set -e

ES_ARGS="--es-host opensearch:9200 --es-user $ES_USER --es-pass $ES_PASSWORD"
WORK=/tmp/tables
SPLIT_BYTES=250000000   # files larger than this are split before upload
SPLIT_ROWS=2000000      # rows per part

echo "$DATA_TABLES" | while IFS='|' read -r name path; do
    [ -z "$name" ] && continue
    src="/data/$path"
    if [ ! -e "$src" ]; then
        echo "Error: $src not found for table $name."
        echo "For the test-bed data, set TESTBED_DATA_DIR in .env to the folder holding it."
        exit 1
    fi

    # Stage every file under a path with no spaces: a symlink when it can be used as is,
    # a cleaned copy when its first column has no header.
    rm -rf "$WORK/$name" && mkdir -p "$WORK/$name"
    if [ -d "$src" ]; then
        find "$src" -maxdepth 1 -name '*.csv' | sort > "$WORK/$name.files"
    else
        echo "$src" > "$WORK/$name.files"
    fi
    count=0
    while read -r file; do
        count=$((count + 1))
        base="$WORK/$name/$(printf '%04d' "$count")"
        source_file="$file"
        first_header=$(head -n 1 "$file" | cut -d, -f1)
        if [ "$first_header" = '""' ] || [ -z "$first_header" ]; then
            cut -d, -f2- "$file" > "$base.src"
            source_file="$base.src"
        fi
        if [ "$(wc -c < "$source_file")" -gt "$SPLIT_BYTES" ]; then
            # Conductor reads a file whole to check its headers, which fails past Node's
            # string limit (about 512 MB): split it into parts, each with the header.
            header=$(head -n 1 "$source_file")
            tail -n +2 "$source_file" | split -l "$SPLIT_ROWS" - "$base-part-"
            for part in "$base"-part-*; do
                { printf '%s\n' "$header"; cat "$part"; } > "$part.csv"
                rm "$part"
            done
            rm -f "$base.src"
        elif [ "$source_file" = "$base.src" ]; then
            mv "$base.src" "$base.csv"
        else
            ln -s "$file" "$base.csv"
        fi
    done < "$WORK/$name.files"
    [ "$count" -gt 0 ] || { echo "Error: no CSV files in $src for table $name."; exit 1; }

    expected=0
    for staged in "$WORK/$name"/*.csv; do
        expected=$((expected + $(wc -l < "$staged") - 1))
    done

    echo "Uploading $name: $count file(s), $expected rows, from $path"
    # shellcheck disable=SC2086 # ES_ARGS is meant to split into flags
    node dist/main.js upload-es -f "$WORK/$name"/*.csv -i "$name-index" $ES_ARGS
    rm -rf "$WORK/$name"

    # conductor exits 0 even when OpenSearch rejects every record, so compare counts.
    # Counting lines assumes no quoted field spans two lines, which holds for these tables.
    wget -qO- --post-data='' "http://opensearch:9200/$name-index/_refresh" > /dev/null
    loaded=$(wget -qO- "http://opensearch:9200/$name-index/_count" | sed -n 's/.*"count":\([0-9]*\).*/\1/p')
    if [ "$loaded" != "$expected" ]; then
        echo "Error: $name-index holds ${loaded:-no} records; the files have $expected rows. See the rejections above."
        exit 1
    fi
    echo "Loaded $name: $loaded records"
done || exit 1

echo "All tables loaded."
