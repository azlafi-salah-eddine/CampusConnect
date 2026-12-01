<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Categorie extends Model
{
    use HasFactory;

    protected $table = 'CATEGORIE';

    protected $primaryKey = 'id_categorie';

    public $timestamps = false;

    protected $fillable = ['nom_categorie', 'description'];

    public function materiels(): HasMany
    {
        return $this->hasMany(Materiel::class, 'id_categorie', 'id_categorie');
    }

    public function evenements(): HasMany
    {
        return $this->hasMany(Evenement::class, 'id_categorie', 'id_categorie');
    }
}
