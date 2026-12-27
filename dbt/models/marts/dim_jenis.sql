-- Sembilan jenis dari sumber, plus kelompok yang lebih gampang dibaca.
select
    {{ dbt.hash('jenis') }} as jenis_id,
    jenis,
    case
        when jenis like 'Pekerjaan Konstruksi%' then 'Konstruksi'
        when jenis = 'Pengadaan Barang' then 'Barang'
        when jenis like 'Jasa Konsultansi%' then 'Konsultan'
        when jenis = 'Jasa Lainnya' then 'Jasa lainnya'
        else 'Nggak tercatat'
    end as kelompok
from (select distinct jenis from {{ ref('stg_tender') }}) as j
