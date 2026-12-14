import Foundation
import Metal
let gpu = MTLCreateSystemDefaultDevice()!
let queue = gpu.makeCommandQueue()!
let options = MTLCompileOptions()
let lib = try gpu.makeLibrary(source: String(contentsOfFile:"cache/ratio",encoding:.utf8) + String(contentsOfFile:"film.metal",encoding:.utf8),options:options)
let pipeline = try gpu.makeComputePipelineState(function:lib.makeFunction(name:"film")!)
func load(_ name:String) -> MTLTexture {
    let sdf = name=="sdf"
    let bytes = try! Data(contentsOf:URL(fileURLWithPath:"cache/"+name),options:.mappedIfSafe)
    return bytes.withUnsafeBytes { p in
        let w = sdf ? 2400 : Int(p.load(as:UInt32.self))
        let h = sdf ? 1400 : Int(p.load(fromByteOffset:4,as:UInt32.self))
        let desc = MTLTextureDescriptor.texture2DDescriptor(pixelFormat:sdf ? .r32Float : .rgba8Unorm,width:w,height:h,mipmapped:false)
        desc.storageMode = .shared
        let tex = gpu.makeTexture(descriptor:desc)!
        tex.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:p.baseAddress!+(sdf ? 0:8),bytesPerRow:4*w)
        return tex
    }
}
let assets = ["home","case","choice","lab","phones","type","avatar","sdf"].map {load($0)}
let args=CommandLine.arguments
let w=Int(args[1])!, h=w*9/16, fps=Int(args[2])!
let samples=Int(args[3])!
let frames=args[4]=="range" ? Array(Int(args[5])!..<Int(args[6])!) : args.dropFirst(4).map { Int((Double($0)!*Double(fps)).rounded()) }
let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:w,height:h,mipmapped:false)
desc.storageMode = .shared
desc.usage = [.shaderWrite]
let outs=(0..<3).map{ _ in gpu.makeTexture(descriptor:desc)! }
var pending=[(MTLCommandBuffer,MTLTexture)]()
var data=Data(count:4*w*h)
func output() {
    let (cb,dst) = pending.removeFirst()
    cb.waitUntilCompleted()
    if let err=cb.error {fatalError(err.localizedDescription)}
    data.withUnsafeMutableBytes {p in dst.getBytes(p.baseAddress!,bytesPerRow:w*4,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0) }
    FileHandle.standardOutput.write(data)
}
for (i,f) in frames.enumerated(){
    autoreleasepool {
        if pending.count==3 {output()}
        let dst=outs[i%3]
        let cb=queue.makeCommandBuffer()!
        let enc=cb.makeComputeCommandEncoder()!
        enc.setComputePipelineState(pipeline)
        var params=SIMD4<Float>(Float(f)/Float(fps),Float(w),Float(h),Float(samples))
        enc.setBytes(&params,length:16,index:0)
        enc.setTexture(dst,index:0)
        for (j,a) in assets.enumerated(){enc.setTexture(a,index:j+1)}
        enc.dispatchThreads(MTLSize(width:w,height:h,depth:1),threadsPerThreadgroup:MTLSize(width:16,height:16,depth:1))
        enc.endEncoding()
        cb.commit()
        pending.append((cb,dst))
        if i%120==0 && frames.count>60 {FileHandle.standardError.write(Data("Frame \(i)/\(frames.count)\n".utf8))}
    }
}
while !pending.isEmpty {output()}
