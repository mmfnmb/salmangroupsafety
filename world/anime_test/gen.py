import torch, time, sys
from diffusers import StableDiffusionPipeline, LCMScheduler
torch.set_num_threads(4)
t=time.time()
pipe=StableDiffusionPipeline.from_pretrained('/tmp/anyv5',torch_dtype=torch.float32,safety_checker=None,requires_safety_checker=False,variant='fp16')
pipe.scheduler=LCMScheduler.from_config(pipe.scheduler.config)
pipe.load_lora_weights('/tmp/lcm'); pipe.fuse_lora()
print('loaded',round(time.time()-t),flush=True)
NEG='photo, realistic, 3d render, blurry, lowres, text, watermark, signature, deformed, extra fingers, bad anatomy, ugly'
STY='anime screencap, masterpiece, best quality, cel shading, bold clean lineart, flat colors, hand drawn, vibrant, '
shots={
 's1':STY+'wide shot of a city street in the afternoon, several people walking, buildings, power lines, blue sky with clouds, detailed anime background',
 's2':STY+'two young men walking side by side on a city street, side view, dark hair, casual jackets, buildings behind, afternoon light',
 's3':STY+'close-up of a young man looking up at the sky, wide shocked eyes, black hair, dramatic lighting, sky behind him',
 's4':STY+'a huge missile falling from the sky toward a city, smoke trail, low angle looking up, dramatic clouds, buildings, intense',
 's5':STY+'extreme close up of a wide open anime eye with a missile reflected in the pupil, sharp lines, dramatic',
}
for k,p in shots.items():
    t=time.time(); g=torch.Generator().manual_seed(7)
    im=pipe(p,negative_prompt=NEG,num_inference_steps=4,guidance_scale=1.5,width=704,height=400,generator=g).images[0]
    im.save(f'{k}.png'); print(k,round(time.time()-t),flush=True)
print('ALL DONE',flush=True)
