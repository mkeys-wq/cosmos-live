# Gera data/curated/ceu.json (estrelas até magnitude 5,5, linhas e nomes das constelações, objetos Messier)
# a partir dos dados do d3-celestial (Olaf Frohn, licença BSD-3; cópia em vendor/d3-celestial-data/LICENSE.txt).
# Uso: python3 scripts/dados/ceu.py <pasta data do pacote d3-celestial>
import json, sys
D = sys.argv[1] if len(sys.argv) > 1 else 'node_modules/d3-celestial/data'
L = lambda f: json.load(open(f'{D}/{f}'))
PT = {'And':'Andrómeda','Ant':'Máquina Pneumática','Aps':'Ave do Paraíso','Aqr':'Aquário','Aql':'Águia','Ara':'Altar','Ari':'Carneiro','Aur':'Cocheiro','Boo':'Boieiro','Cae':'Buril','Cam':'Girafa','Cnc':'Caranguejo','CVn':'Cães de Caça','CMa':'Cão Maior','CMi':'Cão Menor','Cap':'Capricórnio','Car':'Quilha','Cas':'Cassiopeia','Cen':'Centauro','Cep':'Cefeu','Cet':'Baleia','Cha':'Camaleão','Cir':'Compasso','Col':'Pomba','Com':'Cabeleira de Berenice','CrA':'Coroa Austral','CrB':'Coroa Boreal','Crv':'Corvo','Crt':'Taça','Cru':'Cruzeiro do Sul','Cyg':'Cisne','Del':'Golfinho','Dor':'Dourado','Dra':'Dragão','Equ':'Cavalo Menor','Eri':'Erídano','For':'Fornalha','Gem':'Gémeos','Gru':'Grou','Her':'Hércules','Hor':'Relógio','Hya':'Hidra','Hyi':'Hidra Macho','Ind':'Índio','Lac':'Lagarto','Leo':'Leão','LMi':'Leão Menor','Lep':'Lebre','Lib':'Balança','Lup':'Lobo','Lyn':'Lince','Lyr':'Lira','Men':'Mesa','Mic':'Microscópio','Mon':'Unicórnio','Mus':'Mosca','Nor':'Esquadro','Oct':'Oitante','Oph':'Ofiúco','Ori':'Orion','Pav':'Pavão','Peg':'Pégaso','Per':'Perseu','Phe':'Fénix','Pic':'Pintor','Psc':'Peixes','PsA':'Peixe Austral','Pup':'Popa','Pyx':'Bússola','Ret':'Retículo','Sge':'Flecha','Sgr':'Sagitário','Sco':'Escorpião','Scl':'Escultor','Sct':'Escudo','Ser':'Serpente','Ser1':'Serpente','Ser2':'Serpente','Sex':'Sextante','Tau':'Touro','Tel':'Telescópio','Tri':'Triângulo','TrA':'Triângulo Austral','Tuc':'Tucano','UMa':'Ursa Maior','UMi':'Ursa Menor','Vel':'Vela','Vir':'Virgem','Vol':'Peixe Voador','Vul':'Raposa'}
STAR_PT = {'Sirius':'Sírio','Polaris':'Estrela Polar','Betelgeuse':'Betelgeuse','Canopus':'Canopo','Arcturus':'Arcturo','Vega':'Vega','Capella':'Capela','Rigel':'Rigel','Procyon':'Prócion','Achernar':'Achernar','Altair':'Altair','Aldebaran':'Aldebarã','Antares':'Antares','Spica':'Espiga','Pollux':'Pólux','Castor':'Castor','Fomalhaut':'Fomalhaut','Deneb':'Deneb','Regulus':'Régulo'}
TYPE_PT = {'gc':'Enxame globular','oc':'Enxame aberto','pn':'Nebulosa planetária','snr':'Resto de supernova','sfr':'Nebulosa de emissão','en':'Nebulosa de emissão','rn':'Nebulosa de reflexão','bn':'Nebulosa','g':'Galáxia','s':'Galáxia espiral','sd':'Galáxia espiral','i':'Galáxia irregular','e':'Galáxia elíptica','e0':'Galáxia elíptica','s0':'Galáxia lenticular','pos':'Grupo de estrelas','ds':'Estrela dupla','oc+en':'Enxame e nebulosa','dn':'Nebulosa escura','*':'Estrela','**':'Estrela dupla','ast':'Asterismo','mw':'Nuvem estelar'}
DSO_PT = {'Crab Nebula':'Nebulosa do Caranguejo','Andromeda Galaxy':'Galáxia de Andrómeda','Orion Nebula':'Nebulosa de Orion','Pleiades':'Plêiades','Beehive Cluster':'Presépio','Lagoon Nebula':'Nebulosa da Lagoa','Ring Nebula':'Nebulosa do Anel','Dumbbell Nebula':'Nebulosa do Haltere','Whirlpool Galaxy':'Galáxia do Remoinho','Triangulum Galaxy':'Galáxia do Triângulo','Sombrero Galaxy':'Galáxia do Sombrero','Eagle Nebula':'Nebulosa da Águia','Omega Nebula':'Nebulosa Ómega','Trifid Nebula':'Nebulosa Trífida','Hercules Cluster':'Enxame de Hércules','Wild Duck Cluster':'Enxame do Pato Selvagem','Butterfly Cluster':'Enxame da Borboleta','Ptolemy Cluster':'Enxame de Ptolomeu','Bode\'s Galaxy':'Galáxia de Bode','Cigar Galaxy':'Galáxia do Charuto','Pinwheel Galaxy':'Galáxia do Cata-vento','Owl Nebula':'Nebulosa do Mocho','Black Eye Galaxy':'Galáxia do Olho Negro','Sunflower Galaxy':'Galáxia do Girassol','Little Dumbbell Nebula':'Pequena Nebulosa do Haltere','Andromeda':'Galáxia de Andrómeda','Praesepe':'Presépio','Blackeye Galaxy':'Galáxia do Olho Negro','Bode´s Galaxy':'Galáxia de Bode','Great Hercules Cluster':'Grande Enxame de Hércules','Pinwheel':'Galáxia do Cata-vento','Ptolemy´s Cluster':'Enxame de Ptolomeu','Sombrero':'Galáxia do Sombrero','Southern Pinwheel':'Cata-vento do Sul','Spindle':'Galáxia do Fuso','Triangulum':'Galáxia do Triângulo','Whirlpool':'Galáxia do Remoinho','Milky Way patch':'Nuvem estelar de Sagitário','4 Star asterism':'Asterismo de 4 estrelas','Cetus A':'Cetus A','Virgo A':'Virgo A','Cat’s Eye Galaxy':'Galáxia do Olho de Gato'}
def main():
    stars = []
    names = L('starnames.json')
    for f in L('stars.6.json')['features']:
        m = f['properties']['mag']
        if m > 5.5: continue
        ra, de = f['geometry']['coordinates']
        bv = f['properties'].get('bv'); bv = float(bv) if bv not in (None, '') else 0.6
        n = names.get(str(f['id']), {})
        nm = STAR_PT.get(n.get('name'), n.get('name') or '') if m <= 2.6 or n.get('name') in STAR_PT else ''
        row = [round(ra % 360, 3), round(de, 3), round(m, 2), round(bv, 2)]
        if nm: row.append(nm)
        if n.get('c'): row += ([] if nm else ['']) + [n.get('c'), (n.get('bayer') or '')]
        stars.append(row)
    lines = {}
    for f in L('constellations.lines.json')['features']:
        lines[f['id']] = [[[round(p[0] % 360, 3), round(p[1], 3)] for p in seg] for seg in f['geometry']['coordinates']]
    cons = []
    for f in L('constellations.json')['features']:
        p = f['properties']; ra, de = f['geometry']['coordinates']
        cons.append({'id': f['id'], 'name': PT.get(f['id'], p['name']), 'la': p['name'], 'ra': round(ra % 360, 2), 'dec': round(de, 2), 'rank': int(p.get('rank', 3))})
    dsos = []
    for f in L('messier.json')['features']:
        p = f['properties']; ra, de = f['geometry']['coordinates']
        alt = p.get('alt') or ''
        dsos.append({'id': f['id'], 'name': DSO_PT.get(alt, alt), 'ngc': p.get('desig', ''), 'type': TYPE_PT.get(p.get('type'), 'Objeto de céu profundo'), 'mag': p.get('mag'), 'ra': round(ra % 360, 3), 'dec': round(de, 3)})
    out = {'_meta': {'source': 'd3-celestial (Olaf Frohn), dados derivados do catálogo Hipparcos/HYG, linhas de constelações e catálogo Messier; licença BSD-3', 'source_url': 'https://github.com/ofrohn/d3-celestial', 'epoch': 'J2000', 'mag_limit': 5.5,
            'format': {'stars': '[ra°, dec°, magnitude, índice de cor B-V, nome?, constelação?, letra de Bayer?]', 'lines': 'constelação → segmentos [[ra°, dec°], ...]'}},
           'stars': stars, 'lines': lines, 'constellations': cons, 'dsos': dsos}
    json.dump(out, open('data/curated/ceu.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(stars), 'estrelas', len(lines), 'constelações', len(dsos), 'Messier', sum(1 for s in stars if len(s) > 4 and s[4]), 'com nome')


if __name__ == '__main__':
    main()
