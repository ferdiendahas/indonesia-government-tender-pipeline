-- Paket yang masih rencana (RUP): belum ada pemenang, cuma ada anggarannya (pagu).
select
    ocid as rencana_id,
    cast(pagu as numeric) as pagu,
    cast(tahun_anggaran as {{ dbt.type_int() }}) as tahun_anggaran
from {{ source('mentah', 'tender') }}
where tahap = 'planning'
