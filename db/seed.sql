INSERT INTO maps(name) VALUES
 ('Abyss'),('Ascent'),('Bind'),('Fracture'),('Haven'),('Lotus'),('Pearl'),('Split'),('Sunset')
ON CONFLICT(name) DO NOTHING;

INSERT INTO agents(name, role) VALUES
 ('Brimstone','Controller'),('Viper','Controller'),('Omen','Controller'),('Astra','Controller'),('Clove','Controller'),
 ('Jett','Duelist'),('Raze','Duelist'),('Phoenix','Duelist'),('Reyna','Duelist'),('Yoru','Duelist'),('Neon','Duelist'),('Iso','Duelist'),
 ('Sova','Initiator'),('Breach','Initiator'),('Skye','Initiator'),('KAY/O','Initiator'),('Fade','Initiator'),('Gekko','Initiator'),('Tejo','Initiator'),
 ('Sage','Sentinel'),('Cypher','Sentinel'),('Killjoy','Sentinel'),('Chamber','Sentinel'),('Deadlock','Sentinel'),('Vyse','Sentinel')
ON CONFLICT(name) DO NOTHING;
