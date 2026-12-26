from PIL import Image, ImageDraw, ImageFont
names = [l.strip() for l in open('names.txt', encoding='utf-8') if l.strip()]
F = lambda s, w='Black': (lambda f: (f.set_variation_by_name(w), f)[1])(ImageFont.truetype('/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball/war/Cairo.ttf', s, layout_engine=ImageFont.Layout.RAQM))
TOP = [('إمبراطورية التنين', 98, 'تنانين النار', 'الجبال'), ('إمبراطورية الذهب', 95, 'جيش مرتزقة ضخم', 'الرمال'), ('إمبراطورية الليل', 92, 'قتلة الظلام', 'الجليد'),
       ('إمبراطورية النيزك', 90, 'أسطول ونيازك', 'البحار'), ('مملكة الجليد الأبدي', 87, 'عمالقة الثلج', 'الجليد'), ('اتحاد الحديد', 85, 'دروع ومنجنيق', 'الجبال'),
       ('إمبراطورية تاجور', 82, 'فرسان الجمال', 'الرمال'), ('مملكة الغابة الخضرا', 79, 'رماة السهام', 'الغابات'), ('جزر الأمواج العالية', 76, 'قراصنة البحر', 'البحار'),
       ('مملكة الورد الأسود', 74, 'سحرة الأشواك', 'الغابات')]
W, H = 1280, 1500; im = Image.new('RGB', (W, H), (18, 20, 34)); d = ImageDraw.Draw(im)
d.text((W / 2, 70), 'أقوى 10 دول في العالم', font=F(64), fill=(255, 215, 80), anchor='mm', direction='rtl')
for k, (nm, p, unit, cont) in enumerate(TOP):
    y = 160 + k * 132; idx = names.index(nm) + 1
    d.rounded_rectangle((40, y, W - 40, y + 116), radius=18, fill=(34, 38, 60))
    d.text((W - 90, y + 58), str(k + 1), font=F(60), fill=(255, 215, 80), anchor='mm')
    fl = Image.open(f'flags/{idx:03d}.png').resize((132, 88)); im.paste(fl, (W - 290, y + 14))
    d.text((W - 320, y + 38), nm, font=F(40), fill=(255, 255, 255), anchor='rm', direction='rtl')
    d.text((W - 320, y + 86), f'قارة {cont} — {unit}', font=F(26, 'SemiBold'), fill=(190, 200, 230), anchor='rm', direction='rtl')
    bw = int(380 * p / 100); d.rounded_rectangle((70, y + 44, 70 + 380, y + 72), radius=12, fill=(60, 64, 90)); d.rounded_rectangle((70, y + 44, 70 + bw, y + 72), radius=12, fill=(230, 80, 60) if k < 3 else (240, 170, 60))
    d.text((470, y + 58), f'{p}', font=F(32), fill=(255, 255, 255), anchor='lm')
im.save('top10.png'); print('ok')
