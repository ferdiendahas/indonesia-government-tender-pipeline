-- Tender yang udah ada pemenangnya. Satu baris = satu tender.
select
    ocid as tender_id,
    trim(judul) as judul,
    -- "kgr_nama" itu nama kolom yang kebawa jadi isi di sumbernya.
    case when jenis = 'kgr_nama' then 'Nggak tercatat' else jenis end as jenis,
    lpse_id,
    lpse,
    nullif(trim(instansi), '') as instansi,
    nullif(trim(jenis_instansi), '') as jenis_instansi,
    nullif(trim(satker), '') as satker,
    {{ tanggal_wajar('tanggal_tayang') }} as tanggal_tayang,
    {{ tanggal_wajar('tanggal_menang') }} as tanggal_menang,
    cast(hps as numeric) as hps,
    cast(nilai_kontrak as numeric) as nilai_kontrak,
    {{ rapihin_nama('pemenang') }} as pemenang,
    ocid_rencana
from {{ source('mentah', 'tender') }}
where tahap = 'complete'
