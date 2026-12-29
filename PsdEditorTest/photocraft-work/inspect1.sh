cd /root/photocraft-work
for L in 2 3 4 5 6; do
  echo "=== gradient.fill.get layer $L"
  photocraft-cli run '按钮-测试.psd' --cmd gradient.fill.get --params "{\"layer\":$L}" 2>&1 | head -c 2000
  echo
done
echo "=== pixels"
photocraft-cli run '按钮-测试.psd' --cmd document.pixel --params '{"x":150,"y":70}' --cmd document.pixel --params '{"x":60,"y":45}' --cmd document.pixel --params '{"x":150,"y":40}' --cmd document.pixel --params '{"x":150,"y":100}' --cmd document.pixel --params '{"x":68,"y":70}' 2>&1 | head -c 3000
echo
