-- Pemenang tender. Nama tanpa tanda badan usaha (PT, CV, dan sejenisnya) bisa jadi nama orang,
-- jadi disamarin. Totalnya tetap benar, karena kodenya masih ada.
select
    pemenang_id,
    case when badan_usaha then pemenang else 'Disamarkan' end as pemenang,
    badan_usaha
from {{ ref('kunci_pemenang') }}
