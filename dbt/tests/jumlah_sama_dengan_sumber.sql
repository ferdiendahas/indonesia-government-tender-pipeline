-- Pencocokan: jumlah tender dan pemenang harus sama persis dengan yang ditulis di situs sumbernya.
with hasil as (
    select 'tender' as jenis, count(*) as jumlah from {{ source('mentah', 'tender') }}
    union all
    select 'pemenang', count(*) from {{ ref('fakta_tender') }}
)
select s.jenis, s.jumlah as di_sumber, h.jumlah as di_sini
from {{ source('mentah', 'jumlah_sumber') }} as s
full outer join hasil as h on h.jenis = s.jenis
where s.jumlah is null or h.jumlah is null or s.jumlah <> h.jumlah
