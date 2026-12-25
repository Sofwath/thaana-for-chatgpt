# Experimental single-line handwriting

Choose Dhivehi handwriting in Lens and crop one line with a little margin. Use dark writing on light paper. In the Media SDK call recognize(file,'dvhand',true). Both force Tesseract raw-line mode 13. The PDF path rejects this mode. Other modes may crash on irregularly cropped lines in native Tesseract. Confirm every word and number.

## Measurement

Using the Viyavi archival subset, we assigned every fifth source image starting with index 0 to evaluation before extracting lines. The training partition produced 714 candidate crops and evaluation produced 185. We estimated cuts from horizontal ink density and the reference line count. Different partitions may share handwriting styles or authors. Training used some of the public benchmark itself, so these are internal development results. Student samples had no usable reference strings.

All scores below use native Tesseract, the same 185 held-out crops and single-line mode 13. Character error is the sum of edit distances divided by 10,035 reference code points after whitespace normalization.

| Model | Edits | Error |
| --- | ---: | ---: |
| Existing integer div model | 7,323 | 72.97% |
| Adapted integer model | 5,300 | 52.82% |
| Public branch model | 4,512 | 44.96% |
| Extended model in private evaluation builds | 4,072 | 40.58% |

The standard printed model with mode 7 scored 64.71% on those crops. The browser runtime may give different results. This is unsuitable for unsupervised use. No accuracy claim applies to full pages, unseen writers, contemporary notes or forms.

## Reproduce from repository root

Use Linux, GNU coreutils, Tesseract 5 with training tools, Python 3.12, Pillow, SciPy, NumPy and pyarrow. In an empty work directory place archival.parquet and the Tesseract best div.traineddata. Its SHA-256 must be 7f923088b173b278ed9d27609fccc9b6571ef7dae11898825d934ed6a2998133. Set SRC to the absolute path of this repository's handwriting folder.

```sh
ln -s /usr/share/tesseract-ocr/5/tessdata/configs configs
python "$SRC/prepare.py" archival.parquet
bash "$SRC/train.sh"
python "$SRC/evaluate.py" dvhand
```

The preparation script checks the data hash, reverses code points for the training labels and normalizes commas and spaces. Tesseract skips unencodable examples. We resumed after 850 iterations and selected the checkpoint by training error up to iteration 3000. Export uses floating-point weights. Training may vary across installations. Public CI pins the earlier model by SHA-256. Private evaluation builds include the extended model. The extended weights are excluded from the public branch.

## Credits

Adapted from the [Tesseract best Dhivehi model](https://github.com/tesseract-ocr/tessdata_best/blob/main/div.traineddata) with the [Viyavi archival subset](https://huggingface.co/datasets/ubaidhullah05/viyavi-handwriting-benchmarks/blob/125ddc7be926f68af0fb17910a39d4f7d7b752fc/data/archival-00000-of-00001.parquet) by ubaidhullah05. Both sources and this adapted model are under Apache 2.0. See the LICENSE in the packaged OCR directory. Training images and personal transcripts are excluded.

The extended model continued from the earlier 3,000-iteration checkpoint for 5,500 additional iterations using a new output prefix. The training tool selected its minimum training-error checkpoint. It reduced errors by 440 on the same 185 evaluation lines. This comparison reuses the development split. No independent new-writer evaluation has been completed.
