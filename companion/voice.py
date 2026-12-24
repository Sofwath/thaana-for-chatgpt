"""Opt-in, offline Dhivehi VITS adapter. Weights are installed separately."""
from functools import lru_cache
from pathlib import Path
import io
import re
import wave

@lru_cache(maxsize=1)
def load(directory):
    from transformers import AutoTokenizer
    from transformers.models.vits.modeling_vits import VitsModel
    options=dict(local_files_only=True,trust_remote_code=False)
    tokenizer=AutoTokenizer.from_pretrained(directory,**options)
    model=VitsModel.from_pretrained(directory,use_safetensors=True,**options).eval()
    return tokenizer,model

def validate(text):
    text=' '.join(text.split())
    if len(text)>400 or not re.search('[ހ-ޥޱ]',text):
        raise ValueError('Use up to 400 characters including Thaana')
    return text

def render(directory,text):
    text=validate(text)
    import torch
    tokenizer,model=load(directory)
    inputs=tokenizer(text,return_tensors='pt')
    if inputs.input_ids.numel()<3:
        raise ValueError('Unsupported script')
    with torch.inference_mode():
        signal=model(**inputs).waveform[0].detach().cpu()
    if not signal.numel() or not torch.isfinite(signal).all() or signal.abs().max()<1e-5:
        raise ValueError('No usable audio')
    output=io.BytesIO()
    with wave.open(output,'wb') as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(model.config.sampling_rate)
        handle.writeframes((signal.clamp(-1,1)*32767).numpy().astype('<i2').tobytes())
    return output.getvalue()

if __name__=='__main__':
    from huggingface_hub import snapshot_download
    path=Path(__file__).resolve().parent/'.voice-div'
    snapshot_download('facebook/mms-tts-div',local_dir=path,
                      allow_patterns=['*.json','*.safetensors'])
    tokenizer,model=load(str(path))
    if len(tokenizer('ދިވެހި').input_ids)<3:
        raise SystemExit('The installed tokenizer did not recognize Thaana.')
    print('Dhivehi model loaded. Run Test voice in Writing Studio to check pronunciation.')
