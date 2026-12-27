-- Pemilik tender. Nomor dari sumbernya kadang kosong, jadi kuncinya dibikin dari nama.
with nama as (
    select
        instansi,
        max(jenis_instansi) as jenis_instansi
    from {{ ref('stg_tender') }}
    where instansi is not null
    group by instansi
)

select
    {{ dbt.hash('instansi') }} as instansi_id,
    replace(instansi, 'Pemerintah Daerah ', '') as instansi,
    case
        when instansi like '%;%' then 'Gabungan'
        when instansi like 'Pemerintah Daerah Kabupaten%' then 'Kabupaten'
        when instansi like 'Pemerintah Daerah Kota%' then 'Kota'
        when instansi like 'Pemerintah Daerah Provinsi%' then 'Provinsi'
        when jenis_instansi = 'KEMENTERIAN' or instansi like 'Kementerian%' then 'Kementerian'
        when jenis_instansi = 'LEMBAGA' then 'Lembaga'
        else 'Lainnya'
    end as tingkat
from nama
union all
select 'U', 'Nggak tercatat', 'Nggak tercatat'
