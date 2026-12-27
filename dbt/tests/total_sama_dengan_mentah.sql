-- Rupiahnya nggak boleh nambah atau ilang di tengah jalan, misalnya gara-gara join yang bikin dobel.
with mentah as (
    select sum(cast(nilai_kontrak as numeric)) as nilai from {{ source('mentah', 'tender') }}
),
hasil as (
    select sum(nilai_kontrak) as nilai from {{ ref('fakta_tender') }}
)
select mentah.nilai as nilai_mentah, hasil.nilai as nilai_hasil
from mentah cross join hasil
where abs(mentah.nilai - hasil.nilai) > 1
