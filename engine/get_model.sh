#!/bin/bash
# Download a model in parallel pieces, then check it against the published fingerprint.
# Usage: engine/get_model.sh mlx-community/Qwen3-8B-4bit models/qwen3-8b
set -e
base="https://huggingface.co/$1/resolve/main"; mkdir -p "$2"; cd "$2"
for f in config.json tokenizer.json tokenizer_config.json vocab.json merges.txt special_tokens_map.json added_tokens.json model.safetensors.index.json; do
  curl -sfL --retry 5 -o "$f" "$base/$f" || rm -f "$f"
done
head=$(curl -sI "$base/model.safetensors" | tr -d '\r')
size=$(echo "$head" | awk 'tolower($1)=="x-linked-size:"{print $2}')
want=$(echo "$head" | awk 'tolower($1)=="x-linked-etag:"{gsub(/"/,"",$2); print $2}')
n=12; step=$(( size / n + 1 ))
get() { # keeps going from where it stopped
  from=$(( $1 * step )); to=$(( from + step - 1 )); [ $to -ge $size ] && to=$(( size - 1 ))
  need=$(( to - from + 1 )); part="part.$1"; touch "$part"
  while have=$(stat -f %z "$part"); [ "$have" -lt "$need" ]; do
    curl -sfL --speed-limit 5000 --speed-time 20 -r $(( from + have ))-$to "$base/model.safetensors" >> "$part" || sleep 1
  done
}
for i in $(seq 0 $(( n - 1 ))); do get "$i" & done; wait
for i in $(seq 0 $(( n - 1 ))); do cat "part.$i" >> model.tmp; rm "part.$i"; done
got=$(shasum -a 256 model.tmp | cut -d' ' -f1)
[ "$got" = "$want" ] && mv model.tmp model.safetensors && echo "ok $1" || { echo "fingerprint does not match"; exit 1; }
