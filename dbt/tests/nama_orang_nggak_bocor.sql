-- Nama yang kebuka nggak boleh punya gelar orang tanpa PT atau CV, misalnya "BUDI S PD" atau "DRS ANDI".
-- Polanya sengaja beda dari yang di kunci_pemenang, biar test ini nggak cuma ngecek dirinya sendiri.
select pemenang_id, pemenang
from {{ ref('dim_pemenang') }}
where pemenang <> 'Disamarkan'
    and (
        not badan_usaha
        or (
            {{ cocok('pemenang', '(^(DRS|IR|DR|HJ|H) )|( (S T|S E|S H|S PD|S KOM|M T|M M|M SI)$)') }}
            and not {{ cocok('pemenang', '(PT|CV|LTD|KAP|KJPP|KSO)') }}
        )
    )
