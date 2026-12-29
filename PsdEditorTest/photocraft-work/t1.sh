cd /root/photocraft-work
echo "=== info"
photocraft-cli info '文字测试-1.psd' 2>&1 | head -c 9000
echo
echo "=== font commands"
photocraft-cli commands 2>&1 | grep -iE 'font|type\.' | head -60
