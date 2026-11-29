
C:\Users\Dotan\Documents\GitHub\super-price-server>python collector.py
מוריד...
גודל קובץ: 1920
לא היה gzip
ראש הקובץ: b'<!DOCTYPE html>\r\n<html>\r\n    <head>\r\n        <title>The resource cannot be found.</title>\r\n        <meta name="viewport" content="width=device-width" />\r\n        <style>\r\n         body {font-family:"Verdana";font-weight:normal;font-size: .7em;color:black;} \r\n         p {font-family:"Verdana";font-weight:normal;color:black;margin-top: -5px}\r\n         b {font-family:"Verdana";font-weight:bold;color:black;margin-top: -5px}\r\n         H1 { font-family:"Verdana";font-weight:normal;font-size:18pt;color'
Traceback (most recent call last):
  File "C:\Users\Dotan\Documents\GitHub\super-price-server\collector.py", line 18, in <module>
    root = ET.fromstring(data)
  File "C:\Users\Dotan\AppData\Local\Python\pythoncore-3.15-64\Lib\xml\etree\ElementTree.py", line 1369, in XML
    parser.feed(text)
    ~~~~~~~~~~~^^^^^^
xml.etree.ElementTree.ParseError: not well-formed (invalid token): line 28, column 64

C:\Users\Dotan\Documents\GitHub\super-price-server>
