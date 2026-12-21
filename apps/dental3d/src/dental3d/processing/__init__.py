"""Catálogo de operaciones del worker. La API solo lee el catálogo; el código pesado se importa en el worker."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Operation:
    id: str
    kinds: tuple[str, ...]  # tipos de estudio sobre los que se aplica
    module: str  # módulo con `run(job: dict) -> dict`
    description: str
    study_params: tuple[str, ...] = ()  # parámetros que son ids de otros estudios del mismo paciente


OPERATIONS: dict[str, Operation] = {
    op.id: op
    for op in (
        Operation("segment_cbct", ("cbct",), "dental3d.processing.segment",
                  "Segmenta el CBCT: un diente por FDI (numeración estimada), maxilar, mandíbula y canal"),
        Operation("register_auto", ("stl",), "dental3d.processing.registration",
                  "Registra un STL numerado contra la segmentación del CBCT (ICP por diente)",
                  ("referenceStudyId",)),
        Operation("label_stl", ("stl",), "dental3d.processing.stl_labels",
                  "Numera el STL alineado por transferencia desde los dientes del CBCT (encía = 0)",
                  ("referenceStudyId",)),
        Operation("measure_roots", ("cbct",), "dental3d.processing.measures",
                  "Raíces y medidas estimadas: entre raíces, cortical y canal", ("stlStudyIds",)),
    )
}
