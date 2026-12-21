"""Enhanced CT multi-frame (un archivo con todos los cortes) y grilla de trabajo de la segmentación."""

import numpy as np
from pydicom.dataset import Dataset, FileDataset, FileMetaDataset
from pydicom.sequence import Sequence
from pydicom.uid import ExplicitVRLittleEndian, generate_uid

from dental3d.dicom_ingest import build_volume, read_series, save_series
from dental3d.processing.segment import LoadedVolume, working_grid

ENHANCED_CT = "1.2.840.10008.5.1.4.1.1.2.1"


def enhanced_ct(nx=20, ny=16, nz=10, spacing=0.15, order=None) -> bytes:
    vol = np.zeros((nz, ny, nx), np.uint16)
    vol[2:7, 4:12, 5:15] = 2500
    order = list(range(nz)) if order is None else order
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = ENHANCED_CT
    meta.MediaStorageSOPInstanceUID = generate_uid()
    meta.TransferSyntaxUID = ExplicitVRLittleEndian
    ds = FileDataset(None, {}, file_meta=meta, preamble=b"\0" * 128)
    ds.SOPClassUID, ds.SOPInstanceUID = ENHANCED_CT, meta.MediaStorageSOPInstanceUID
    ds.StudyInstanceUID, ds.SeriesInstanceUID = generate_uid(), generate_uid()
    ds.Modality, ds.PatientName, ds.PatientID, ds.PatientBirthDate = "CT", "Demo^Paciente", "123", "19700101"
    ds.NumberOfFrames, ds.Rows, ds.Columns = nz, ny, nx
    ds.SamplesPerPixel, ds.PhotometricInterpretation = 1, "MONOCHROME2"
    ds.BitsAllocated, ds.BitsStored, ds.HighBit, ds.PixelRepresentation = 16, 12, 11, 0
    shared = Dataset()
    pm = Dataset()
    pm.PixelSpacing, pm.SliceThickness = [spacing, spacing], spacing
    po = Dataset()
    po.ImageOrientationPatient = [1, 0, 0, 0, 1, 0]
    shared.PixelMeasuresSequence, shared.PlaneOrientationSequence = Sequence([pm]), Sequence([po])
    ds.SharedFunctionalGroupsSequence = Sequence([shared])
    frames = []
    for k in order:
        f = Dataset()
        pp = Dataset()
        pp.ImagePositionPatient = [0, 0, 80.1 + k * spacing]
        pvt = Dataset()
        pvt.RescaleSlope, pvt.RescaleIntercept, pvt.RescaleType = 1, -1000, "HU"
        f.PlanePositionSequence, f.PixelValueTransformationSequence = Sequence([pp]), Sequence([pvt])
        frames.append(f)
    ds.PerFrameFunctionalGroupsSequence = Sequence(frames)
    ds.PixelData = np.stack([vol[k] for k in order]).tobytes()
    import io

    buf = io.BytesIO()
    ds.save_as(buf, enforce_file_format=True)
    return buf.getvalue()


def test_enhanced_ct_is_read_sorted_and_rescaled(tmp_path):
    p = tmp_path / "demo.dcm"
    p.write_bytes(enhanced_ct(order=[3, 0, 9, 1, 5, 2, 8, 4, 7, 6]))
    series, skipped = read_series([("demo.dcm", p)])
    assert len(series) == 1 and not skipped
    vol = build_volume(series[0])
    assert vol.voxels.shape == (10, 16, 20)
    assert vol.voxels.max() == 1500 and vol.voxels.min() == -1000
    assert vol.voxels[2:7, 4:12, 5:15].min() == 1500 and vol.voxels[0].max() == -1000  # orden por posición
    assert np.allclose(vol.spacing, (0.15, 0.15, 0.15))
    assert np.allclose(vol.origin, [0, 0, 80.1])
    meta = save_series(vol, tmp_path / "out", "DENTAL3D^x")
    assert meta["instances"] == 10 and meta["files"] == 1


def test_working_grid_averages_blocks_and_keeps_geometry():
    vox = np.arange(8 * 8 * 8, dtype=np.int16).reshape(8, 8, 8)
    ijk = np.diag([0.15, 0.15, 0.15, 1.0])
    ijk[:3, 3] = [10, 20, 30]
    vol = LoadedVolume(vox, (0.15, 0.15, 0.15), ijk)
    w = working_grid(vol)
    assert w.voxels.shape == (4, 4, 4) and w.spacing == (0.3, 0.3, 0.3)
    # El vóxel (0,0,0) de la grilla nueva está en el centro del bloque 2x2x2 original.
    assert np.allclose(w.ijk_to_lps @ [0, 0, 0, 1], [10.075, 20.075, 30.075, 1])
    assert w.voxels[0, 0, 0] == round(vox[:2, :2, :2].mean())
    assert working_grid(LoadedVolume(vox, (0.3, 0.3, 0.3), ijk)) is not None
