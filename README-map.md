# Field: name the ground from a satellite pixel

A pannable atlas of every held-out pixel in the Landsat scene, painted in false colour from
its own bands. Drag, zoom, click a pixel, and the model names the ground under it with the
full ranking rather than a single confident word. English by default, with an العربية switch
that flips the page to RTL.

## What it does

* All 2,000 test pixels on one canvas, grouped by their true class and painted from bands
  4, 3 and 2 with a 2nd to 98th percentile stretch, so the scene reads as a false-colour
  image rather than a table.
* Drag to pan, scroll to zoom, click a pixel. The side panel gives the predicted class, the
  confidence, the true label and whether they agree.
* The top three classes with their probabilities, so a close call looks like a close call.
* The pixel's first thirty-six band values as a six by six mosaic.
* A legend with the pixel count per class; click a class to fade the rest.

## How to run

```bash
pip install -r requirements.txt
python fetch_data.py    # downloads the Statlog Landsat files, about 100 KB zipped
python train.py         # rebuilds model.joblib and results.json, about 5 seconds
python app.py           # http://127.0.0.1:8090
python -m unittest test_app -q
```

`model.joblib` and `results.json` are committed, so `python app.py` runs without the data.

## The data and the split

Statlog Landsat Satellite (UCI), the multi-spectral values of 6,435 pixels of a Landsat
scene, each with a ground-truth class. The split that ships with the data is used as is:
4,435 training pixels, 2,000 test pixels, so no test pixel is ever seen during fitting.

The data documents seven classes. Class 6, "very damp grey soil", has no rows in either
file, so the model is fitted and scored on the six that exist: red soil, cotton crop, grey
soil, damp grey soil, soil with vegetation stubble, mixture.

## Measured result (2,000 held-out pixels)

| | Value |
| --- | --- |
| Accuracy | 91.1% |
| Macro F1 | 89.8 |
| Majority-class baseline | 23.1% |
| Red soil recall | 99.1% |
| Cotton crop recall | 97.3% |
| Grey soil recall | 92.9% |
| Damp grey soil recall | 66.4% |
| Vegetation stubble recall | 89.9% |
| Mixture recall | 90.6% |

Most of the remaining error is one confusion, damp grey soil against grey soil and against
mixture, which is the pair a human photo-interpreter also struggles with at this resolution.

## Limitations

* Damp grey soil is the weak class at 66.4%: roughly one in three of those pixels is called
  grey soil or mixture.
* The features are raw band values, no spatial context. A pixel is classified alone, with
  no view of its neighbours, so a lone noisy reading has nothing to correct it.
* One scene, one sensor, one region. These numbers do not transfer to other satellites or
  other terrain without retraining.
* The class names come from the dataset documentation; the shipped data cannot be checked
  against the original map here.

## In plain language

A satellite camera records brightness in many wavelength bands. Soil, crops and vegetation
stubble reflect those bands in different proportions, so a row of thirty-six numbers is
often enough to tell them apart. The model learned those proportions from 4,435 pixels whose
class was already known, then was tested on 2,000 it had never seen: it names nine in ten
correctly, against one in four for always guessing the most common class.

It is not magic and it is not perfect. The hard class is damp grey soil, which looks like
ordinary grey soil in these numbers, and about a third of those pixels are misread. The page
shows every class score so that weakness is visible instead of hidden behind one word.

## Files

```
app.py            the page, the API and the model loading, standard library only
train.py          the fit and every number in the table above
test_app.py       seven checks: shapes, ordering, sample labels, results, server
fetch_data.py     downloads the Statlog Landsat files from UCI
static/           index.html, app.js, style.css
fonts/            Tajawal, Regular and Bold, SIL Open Font License
results.json      the measured numbers the page prints
model.joblib      the fitted model
```

## Licence

Code MIT. Data: Statlog Landsat Satellite, UCI Machine Learning Repository. Font: Tajawal,
SIL OFL 1.1.
