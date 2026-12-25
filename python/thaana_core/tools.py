"""Additional tools, kept separate from the RC6 server entry point."""
import json
import os
import shutil
import unicodedata
from functools import lru_cache
from importlib.util import find_spec
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from . import batch, call, normalize_digits
from . import media_agent as media
from .catalog import audit

Text = Annotated[str, Field(min_length=1, max_length=8000, strict=True)]
Word = Annotated[str, Field(min_length=1, max_length=80, strict=True)]
# A glossary is keyed by source text, which may be as long as a catalog value.
Glossary = Annotated[dict[Annotated[str,Field(max_length=1000)],Annotated[str,Field(max_length=1000)]],Field(max_length=250)]
Catalog = Annotated[dict[Annotated[str,Field(max_length=100)],Annotated[str,Field(max_length=1000)]],Field(max_length=250)]
Payload = Annotated[str, Field(min_length=4, max_length=4000000, strict=True)]
Language = Literal['div','eng','div+eng']
Sample = Annotated[str, Field(max_length=2000)]
HERE = Path(__file__).parent


class Capabilities(BaseModel):
    node: bool
    image_ocr: bool
    handwriting: bool
    pdf_ocr: bool
    transcription: bool
    synthesis: bool
    diarization: bool
    max_input_bytes: int = 3000000
    max_pdf_pages: int = 3


class Box(BaseModel):
    x0:int
    x1:int
    y0:int
    y1:int


class Line(BaseModel):
    text:str
    bbox:Box
    confidence:float


class FieldValue(BaseModel):
    label:str
    value:str
    bbox:Box


class MergeCandidate(BaseModel):
    row:int
    column:int
    rowSpan:int
    colSpan:int


class Page(BaseModel):
    page:int
    width:int
    height:int
    text:str
    lines:list[Line]
    order:list[int]
    fields:list[FieldValue]
    cells:list[list[str]]
    stamps:list[Box]
    ruled:bool
    spans:list[MergeCandidate]
    review_required:bool=True


class Document(BaseModel):
    pages:list[Page]


class Artifact(BaseModel):
    mime:Literal['audio/wav','application/pdf']
    data:str
    sha256:str


class TimedWord(BaseModel):
    text:str
    start:float
    end:float


class Turn(BaseModel):
    speaker:str
    start:float
    end:float


class Turns(BaseModel):
    turns:list[Turn]
    review_required:bool=True


class Transcript(BaseModel):
    text:str
    words:list[TimedWord]


class Translation(BaseModel):
    translations:dict[str,str]
    unresolved:list[str]
    review_required:bool=True


class Validation(BaseModel):
    passed:bool
    issues:list[tuple[str,str]]


class Analysis(BaseModel):
    stem:str
    suffix:str
    role:str


class Morphology(BaseModel):
    candidates:list[Analysis]


class Entry(BaseModel):
    known:bool
    spellings:list[str]
    terms:list[tuple[str,str]]


class Normalized(BaseModel):
    value:str
    changed:bool


class Score(BaseModel):
    characters:int
    character_edits:int
    cer:float
    words:int
    word_edits:int
    wer:float


def distance(left,right):
    row=list(range(len(right)+1))
    for i,x in enumerate(left,1):
        prior,row=row,[i]
        for j,y in enumerate(right,1):
            row.append(min(row[-1]+1,prior[j]+1,prior[j-1]+(x!=y)))
    return row[-1]


@lru_cache(maxsize=1)
def labels():
    return json.loads((HERE/'labels.json').read_text(encoding='utf8'))


def register(server,readonly,review):
    def tool(fn):
        return server.tool(annotations=readonly)(fn)

    @tool
    def capabilities() -> Capabilities:
        """Check configured runtimes and model files before sending media. Hashes are verified at use."""
        node=bool(shutil.which('node'))
        root=media.media_root() if os.getenv('THAANA_MEDIA') else None
        def installed(name):
            return bool(root and (root/name).is_file())
        tess=bool(node and shutil.which('tesseract'))
        image=tess and find_spec('PIL') is not None
        audio=bool(find_spec('onnxruntime') and find_spec('numpy'))
        printed=installed('ocr/div.traineddata.gz')
        return Capabilities(node=node,image_ocr=image and printed,
            handwriting=image and installed('ocr/dvhand.traineddata.gz'),
            pdf_ocr=image and printed and find_spec('pymupdf') is not None,
            transcription=audio and installed('voice/recognition.onnx') and installed('voice/recognition.json'),
            diarization=bool(find_spec('sherpa_onnx')) and all(Path(os.getenv(k,'')).is_file()
                for k in ('THAANA_SEGMENTATION','THAANA_EMBEDDING')),
            synthesis=node and audio and Path(os.getenv('THAANA_TTS_MODEL','')).is_file())

    @tool
    def ocr(image_base64: Payload, language:Language='div', single_line:bool=False) -> Page:
        """Read printed PNG, JPEG or WebP. Return line boxes, uncalibrated scores, fields and estimated cells."""
        return Page(**media.image(image_base64,language,single_line))

    @tool
    def handwriting(image_base64:Payload) -> Page:
        """Experimental recognition of one cropped handwritten Thaana line. Verify every word."""
        return Page(**media.image(image_base64,'dvhand',True))

    @tool
    def extract_document(pdf_base64:Payload, language:Language='div') -> Document:
        """Raster OCR on up to three PDF pages. Check reading order and OCR against the original."""
        return Document(**media.document(pdf_base64,language))

    @tool
    def extract_tables(image_base64:Payload, language:Language='div') -> Page:
        """Estimate cells from dividers and word positions in a table image. Use extract_document for PDFs."""
        return Page(**media.image(image_base64,language,False))

    @tool
    def searchable_pdf(pdf_base64:Payload, language:Language='div') -> Artifact:
        """Return a flattened PDF copy as base64 with OCR text. Original forms and signatures are lost."""
        return Artifact(**media.document(pdf_base64,language,True))

    @tool
    def transcribe(wav_base64:Payload) -> Transcript:
        """Transcribe 16 kHz mono PCM16 WAV. Word times are approximate seconds."""
        return Transcript(**media.recognize_audio(wav_base64))

    @tool
    def diarize(wav_base64:Payload, count:Annotated[int,Field(strict=True,ge=1,le=16)]|None=None) -> Turns:
        """Group mono PCM16 16 kHz speech into anonymous time intervals in seconds. Labels apply to this clip only."""
        return Turns(turns=media.speaker_turns(wav_base64,count))

    @tool
    def speak(text:Annotated[str,Field(min_length=1,max_length=400)]) -> Artifact:
        """Noncommercial local Dhivehi voice. Return a base64 WAV. No autoplay or model downloads."""
        return Artifact(**media.speak(text))

    @tool
    def translate_catalog(source:Catalog, glossary:Glossary|None=None) -> Translation:
        """Draft flat UI labels by exact match. Custom source-text glossary wins. Unknown or invalid entries stay blank."""
        translated={}
        for key,text in source.items():
            proposal=(glossary or {}).get(text,labels().get(text,''))
            translated[key]='' if audit({key:text},{key:proposal}) else proposal
        return Translation(translations=translated,unresolved=[k for k,v in translated.items() if not v])

    @tool
    def validate_localization(source:Catalog,target:Catalog,previous:Catalog|None=None) -> Validation:
        """Check flat catalog placeholders and mark changes to existing source strings for review."""
        issues=audit(source,target)
        if previous is not None:
            issues.extend([k,'changed'] for k in sorted(source.keys()&previous.keys())
                          if source[k]!=previous[k] and target.get(k,'').strip())
        return Validation(passed=not issues,issues=issues)

    @tool
    def review_grammar(text:Text,formal:bool=False) -> review:
        """Return only tense, person, question and register hints with UTF-16 offsets."""
        flags=[x for x in call('spellcheck',text,formal) if x['kind'] in ('tense','person','question','register')]
        return review(findings=flags[:100],truncated=len(flags)>100)

    @tool
    def analyze_morphology(word:Word) -> Morphology:
        """Return possible stem and suffix roles for a single Thaana word. These are hypotheses."""
        return Morphology(candidates=call('morphology',word))

    @tool
    def lookup_dictionary(word:Word) -> Entry:
        """Look up known spellings, compatible Fili candidates and administrative terminology."""
        known,forms,terms=batch([['known',word],['candidates',word],['adminTerms',word]])
        return Entry(known=known,spellings=([word] if known else forms[:25]),terms=terms)

    @tool
    def normalize(text:Text,mode:Literal['nfc','digits','search','speech']='nfc') -> Normalized:
        """Preview normalization. Search and speech values are lossy. Preserve the display string."""
        if mode=='nfc':
            value=unicodedata.normalize('NFC',text)
        elif mode=='digits':
            value=normalize_digits(text)
        else:
            value=call('searchKey' if mode=='search' else 'normalizeSpeech',text)
        return Normalized(value=value,changed=value!=text)

    @tool
    def evaluate(reference:Sample,prediction:Sample) -> Score:
        """Measure code-point CER and whitespace-token WER after NFC and whitespace normalization. Lower is better."""
        a,b=(' '.join(unicodedata.normalize('NFC',x).split()) for x in (reference,prediction))
        if not a:
            raise ValueError('Supply nonempty reference text')
        c,w=distance(a,b),distance(a.split(),b.split())
        n=len(a.split())
        return Score(characters=len(a),character_edits=c,cer=c/len(a),words=n,word_edits=w,wer=w/n)
