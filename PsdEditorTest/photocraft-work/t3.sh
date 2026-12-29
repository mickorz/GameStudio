cd /root/photocraft-work
echo "=== fonts family"
photocraft-cli run '文字测试-1.psd' --cmd type.fonts --params '{"family":"Alimama DongFangDaKai"}' 2>&1 | head -c 1500
echo
echo "=== fonts family cn"
photocraft-cli run '文字测试-1.psd' --cmd type.fonts --params '{"family":"阿里妈妈东方大楷"}' 2>&1 | head -c 1500
echo
echo "=== type.info layer 3"
photocraft-cli run '文字测试-1.psd' --cmd type.info --params '{"layer":3}' 2>&1 | head -c 3000
echo
echo "=== type.info layer 2"
photocraft-cli run '文字测试-1.psd' --cmd type.info --params '{"layer":2}' 2>&1 | head -c 3000
echo
