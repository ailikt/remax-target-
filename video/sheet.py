import sys; from PIL import Image
ts=sys.argv[1:]; n=len(ts); cols=3; rows=(n+2)//3
o=Image.new('RGB',(1080,640*rows))
for i,t in enumerate(ts): o.paste(Image.open(f'build/prev/t{float(t):.2f}.jpg').resize((360,640)),((i%3)*360,(i//3)*640))
o.save('build/prev/sheet.jpg')
