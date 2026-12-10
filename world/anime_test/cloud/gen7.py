import torch, time
from diffusers import StableDiffusionPipeline, LCMScheduler
torch.set_num_threads(4)
pipe=StableDiffusionPipeline.from_pretrained('/tmp/anyv5',torch_dtype=torch.float32,safety_checker=None,requires_safety_checker=False,variant='fp16')
pipe.scheduler=LCMScheduler.from_config(pipe.scheduler.config); pipe.load_lora_weights('/tmp/lcm'); pipe.fuse_lora()
NEG='photo, realistic, 3d render, blurry, lowres, text, watermark, signature, deformed, bad anatomy, ugly, gore, blood, bloody, wounds, severed head, decapitated head, head on the ground, injury close-up, nudity'
STY='anime screencap, masterpiece, best quality, cel shading, bold clean lineart, muted dark colors, dramatic lighting, '
S=[
 ('1_scream',STY+'a woman screaming in fear with both hands over her face, pale light, half of her face in shadow, dark background, emotional'),
 ('2_run',STY+'silhouettes of many people running through thick fog on a ruined street, mouths open, no facial details, ash falling, ominous glow in the distance'),
 ('3_hand',STY+'close-up of a small child\'s hand held in an adult hand, tiny faint round marks on the skin, soft lighting, sad quiet mood, no injury'),
 ('4_arm',STY+'a man looking at his own forearm in horror with tears, small faint circular marks on the skin, shaky, dim room, focus on his terrified expression'),
 ('5_tent',STY+'an emergency tent at night, shadows of people behind a white curtain, dim lantern light, sorrowful mood, no detail'),
 ('6_shoe',STY+'an empty ruined street at dusk with a single small child\'s shoe lying on the ground, smoke in the sky, desolate, quiet'),
 ('7_king',STY+'a stern king in dark armor and crown holding a long sword in a throne room, in front of him a headless-looking figure shown only from behind the shoulders with the upper part hidden by deep shadow and darkness, no head visible, cloak, no blood'),
]
for n,p in S:
    t=time.time(); im=pipe(p,negative_prompt=NEG,num_inference_steps=4,guidance_scale=1.8,width=704,height=400,generator=torch.Generator().manual_seed(77)).images[0]
    im.save(f'c_{n}.png'); print(n,round(time.time()-t),flush=True)
print('ALL DONE',flush=True)
