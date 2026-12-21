"""Convierte un volumen (GIPL/NRRD/NIfTI) en una serie DICOM CT, un archivo por corte axial.

Solo para casos de prueba. No copia ningún dato personal: el paciente es ficticio.
uso: python -I volume_to_dicom.py <volumen> <carpeta_salida> <descripcion> <patient_id> [study_uid]
"""

import sys
from datetime import datetime
from pathlib import Path

import numpy as np
import pydicom
import SimpleITK as sitk
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import CTImageStorage, ExplicitVRLittleEndian, generate_uid

src, out_dir, desc, patient_id = sys.argv[1:5]
study_uid = sys.argv[5] if len(sys.argv) > 5 else generate_uid()
out = Path(out_dir)
out.mkdir(parents=True, exist_ok=True)

img = sitk.ReadImage(src)
arr = sitk.GetArrayFromImage(img).astype(np.int16)  # (z, y, x)
sx, sy, sz = img.GetSpacing()
ox, oy, oz = img.GetOrigin()
direction = np.array(img.GetDirection()).reshape(3, 3)
assert np.allclose(direction, np.eye(3)), "solo se admite dirección identidad (LPS)"

lo, hi = np.percentile(arr, [50, 99.9])
series_uid, frame_uid = generate_uid(), generate_uid()
now = datetime.now()
for k in range(arr.shape[0]):
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = CTImageStorage
    meta.MediaStorageSOPInstanceUID = generate_uid()
    meta.TransferSyntaxUID = ExplicitVRLittleEndian
    ds = FileDataset(None, {}, file_meta=meta, preamble=b"\0" * 128)
    ds.SOPClassUID = CTImageStorage
    ds.SOPInstanceUID = meta.MediaStorageSOPInstanceUID
    ds.StudyInstanceUID, ds.SeriesInstanceUID, ds.FrameOfReferenceUID = study_uid, series_uid, frame_uid
    ds.Modality = "CT"
    ds.ImageType = ["DERIVED", "SECONDARY", "AXIAL"]
    ds.Manufacturer = "InvokeIA (caso de prueba)"
    ds.PatientName = "ANON^" + patient_id
    ds.PatientID = patient_id
    ds.PatientSex = "O"
    ds.StudyDate = ds.SeriesDate = now.strftime("%Y%m%d")
    ds.StudyTime = ds.SeriesTime = now.strftime("%H%M%S")
    ds.StudyDescription = "Caso de ejemplo del visor dental"
    ds.SeriesDescription = desc[:64]
    ds.SeriesNumber, ds.InstanceNumber = 1, k + 1
    ds.PatientPosition = "HFS"
    ds.ImageOrientationPatient = [1, 0, 0, 0, 1, 0]
    ds.ImagePositionPatient = [ox, oy, oz + k * sz]
    ds.SliceLocation = oz + k * sz
    ds.SliceThickness = sz
    ds.SpacingBetweenSlices = sz
    ds.PixelSpacing = [sy, sx]  # [entre filas, entre columnas]
    ds.Rows, ds.Columns = arr.shape[1], arr.shape[2]
    ds.SamplesPerPixel = 1
    ds.PhotometricInterpretation = "MONOCHROME2"
    ds.BitsAllocated, ds.BitsStored, ds.HighBit, ds.PixelRepresentation = 16, 16, 15, 1
    # Valores de gris del CBCT tal cual: no son unidades Hounsfield calibradas.
    ds.RescaleIntercept, ds.RescaleSlope, ds.RescaleType = 0, 1, "US"
    ds.WindowCenter, ds.WindowWidth = int((lo + hi) / 2), int(hi - lo)
    ds.PixelData = arr[k].tobytes()
    ds.save_as(out / f"IM{k + 1:04d}.dcm", enforce_file_format=True)

print(f"{arr.shape[0]} cortes en {out}  study={study_uid}")
pydicom.dcmread(out / "IM0001.dcm")  # se relee para validar
