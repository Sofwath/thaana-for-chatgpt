"""Build local WASM-compatible Dhivehi CTC weights from pinned safetensors."""
from pathlib import Path
import json
import torch
from transformers import Wav2Vec2ForCTC
from huggingface_hub import hf_hub_download
from onnxruntime.quantization import quantize_dynamic, QuantType

repo = 'shahulyn/dhivehi-w2v2-base-ctc-pseudo-v1'
from huggingface_hub import model_info
revision = model_info(repo).sha
print('REVISION',revision,flush=True)
for name in ('vocab.json', 'config.json', 'model.safetensors'):
    folder = Path(hf_hub_download(repo, filename=name, revision=revision)).parent
model = Wav2Vec2ForCTC.from_pretrained(folder, local_files_only=True, use_safetensors=True,
                                        attn_implementation='eager').eval()
vocab = json.loads((folder / 'vocab.json').read_text())
print('TOKENS',vocab,model.config.pad_token_id,flush=True)
target = Path('voice')
tokens = [None] * model.config.vocab_size
for word, index in vocab.items():
    if index < len(tokens):
        tokens[index] = word
(target / 'recognition.json').write_text(json.dumps(dict(tokens=tokens, blank=model.config.pad_token_id)))
torch.onnx.export(model, (torch.zeros(1, 48000),), 'full.onnx', input_names=['samples'],
                  output_names=['logits'], dynamic_axes={'samples':{1:'length'}, 'logits':{1:'frames'}},
                  opset_version=17, dynamo=False)
quantize_dynamic('full.onnx',str(target/'recognition.onnx'),weight_type=QuantType.QInt8,
                 op_types_to_quantize=['MatMul','Gemm'])
print('EXPORTED', (target/'recognition.onnx').stat().st_size)
