#!/usr/bin/env bash
set -eu
export OMP_THREAD_LIMIT=1
combine_tessdata -e div.traineddata div.lstm
find train -name '*.png' -print0 | xargs -0 -P4 -n1 bash -c 'tesseract "$1" "${1%.png}" -l div --tessdata-dir . --psm 13 lstm.train' _
find train -name '*.lstmf' | LC_ALL=C sort | shuf --random-source=div.traineddata > trainlist
lstmtraining --continue_from div.lstm --traineddata div.traineddata --model_output hand --train_listfile trainlist --max_iterations 850 --learning_rate 0.00005 --target_error_rate 0.01
lstmtraining --continue_from hand_checkpoint --traineddata div.traineddata --model_output hand --train_listfile trainlist --max_iterations 3000 --learning_rate 0.00005 --target_error_rate 0.01
lstmtraining --stop_training --continue_from hand_checkpoint --traineddata div.traineddata --model_output dvhand.traineddata
gzip -n -9 -c dvhand.traineddata >dvhand.traineddata.gz
