-- Tiap tahun yang dianalisis harus punya cukup banyak tender. Kalau sumbernya bolong, ketahuan di sini.
{% for t in range(var('tahun_awal'), var('tahun_akhir') + 1) %}
select {{ t }} as tahun, count(*) as tender
from {{ ref('fakta_tender') }} where tahun = {{ t }}
having count(*) < 50000
{% if not loop.last %}union all{% endif %}
{% endfor %}
