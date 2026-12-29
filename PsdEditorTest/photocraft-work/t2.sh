cd /root/photocraft-work
for c in type.fonts type.info type.edit type.setStyle; do echo "##### $c"; photocraft-cli commands "$c" 2>&1; echo; done
echo "=== export original"
photocraft-cli convert '文字测试-1.psd' '文字测试-原样.png' 2>&1 | tail -3
ls -la '文字测试-原样.png'
